import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

// Executable smoke checklist for a deployed CommentGuard (prompt 70). It talks to the app over HTTP
// only, as a browser would: no database access and no server secret. It expects a freshly migrated
// database holding one moderator, and the synthetic fixture (CG-03); a second run needs a fresh
// database. Output holds check IDs, statuses, IDs and counts, never comment text, author labels or
// credentials.

type Status = "PASS" | "FAIL" | "NOT RUN" | "INFO";

interface Result {
  id: string;
  title: string;
  status: Status;
  detail: string;
}

interface ApiComment {
  id: string;
  seedCommentId: string;
  status: string;
  text: string;
  authorLabel: string;
  classification: {
    wordListVersion: number;
    status: string;
    matches: { entry: string; start: number; end: number }[];
  } | null;
}

interface Card {
  classificationId: string | null;
  lastDecisionId: string | null;
}

const WORD_LIST = ["scam", "spam", "free followers", "धोखा"];
const EXPECTED_FLAGGED = ["c-002", "c-003", "c-004", "c-005", "c-007", "c-010", "c-012"];
const HAND_CHECKED: Record<string, { entry: string; start: number; end: number }[]> = {
  "c-002": [{ entry: "scam", start: 0, end: 4 }],
  "c-003": [{ entry: "scam", start: 6, end: 10 }],
  "c-007": [{ entry: "धोखा", start: 10, end: 14 }],
};
const AUDIT_ACTIONS = [
  "auth.login",
  "seed.import",
  "wordlist.save",
  "classification.run",
  "classification.create",
  "decision.create",
  "access.denied",
];

const results: Result[] = [];

function expect(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function check(id: string, title: string, run: () => Promise<string | void>) {
  try {
    const detail = await run();
    results.push({ id, title, status: "PASS", detail: detail ?? "" });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unexpected error";
    results.push({ id, title, status: "FAIL", detail });
  }
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name}.`);
  return value;
}

class Session {
  private cookie = "";
  private csrf = "";

  constructor(readonly origin: string) {}

  get signedIn(): boolean {
    return this.cookie !== "";
  }

  async signIn(email: string, password: string): Promise<Response> {
    const response = await fetch(`${this.origin}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: this.origin },
      body: JSON.stringify({ email, password }),
    });
    const token = /cg_session=([^;]+)/.exec(response.headers.get("set-cookie") ?? "")?.[1];
    if (response.ok && token) {
      this.cookie = `cg_session=${token}`;
      const page = await this.page("/comments");
      this.csrf = /csrfToken\\?":\\?"([0-9a-f]{64})/.exec(page)?.[1] ?? "";
      expect(this.csrf !== "", "the signed-in page carried no CSRF token");
    }
    return response;
  }

  get(path: string): Promise<Response> {
    return fetch(`${this.origin}${path}`, { headers: { cookie: this.cookie }, redirect: "manual" });
  }

  async page(path: string): Promise<string> {
    const response = await this.get(path);
    expect(response.status === 200, `${path} returned ${response.status}`);
    return response.text();
  }

  post(path: string, body: unknown, options: { csrf?: boolean } = {}): Promise<Response> {
    const headers: Record<string, string> = {
      cookie: this.cookie,
      origin: this.origin,
      "content-type": "application/json",
    };
    if (options.csrf !== false) headers["x-csrf-token"] = this.csrf;
    return fetch(`${this.origin}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  }

  async comments(): Promise<ApiComment[]> {
    const response = await this.get("/api/comments?pageSize=100");
    expect(response.status === 200, `GET /api/comments returned ${response.status}`);
    const body = (await response.json()) as { items: ApiComment[] };
    return body.items;
  }
}

// The queue page hands each card's IDs to the browser in the React Server Components payload.
function cardFor(html: string, commentId: string): Card {
  const payload = html.replaceAll('\\"', '"');
  const start = payload.indexOf(`{"id":"${commentId}"`);
  expect(start >= 0, "the comment is not on this queue page");
  const card = payload.slice(start, start + 20_000);
  const classificationId = /"classification":\{"id":"([0-9a-f-]{36})"/.exec(card)?.[1] ?? null;
  const last = /"lastDecisionId":(null|"([0-9a-f-]{36})")/.exec(card);
  expect(last !== null, "the card carried no last-decision field");
  return { classificationId, lastDecisionId: last[2] ?? null };
}

async function main() {
  const origin = required("APP_ORIGIN").replace(/\/$/, "");
  const email = required("SMOKE_EMAIL");
  const password = required("SMOKE_PASSWORD");
  const invalidOrigin = process.env.INVALID_SEED_ORIGIN?.replace(/\/$/, "");
  const serverLog = process.env.SMOKE_SERVER_LOG;
  const fixture = JSON.parse(
    readFileSync(process.env.SEED_FIXTURE_PATH ?? "fixtures/seed-comments.synthetic.json", "utf8"),
  ) as {
    fixtureId: string;
    comments: { seedCommentId: string; text: string; authorLabel: string }[];
  };
  const https = origin.startsWith("https://");
  const session = new Session(origin);
  const bySeedId = new Map<string, ApiComment>();
  let firstDecisionId = "";
  let wordListVersion: number | null = null;

  await check("S01", "Liveness answers", async () => {
    const response = await fetch(`${origin}/api/health/live`);
    expect(response.status === 200, `live returned ${response.status}`);
  });

  await check("S02", "Readiness reports the database ready, uncached", async () => {
    const response = await fetch(`${origin}/api/health/ready`);
    const body = (await response.json()) as { status?: string };
    expect(response.status === 200 && body.status === "ready", `ready returned ${response.status}`);
    expect(/no-store/.test(response.headers.get("cache-control") ?? ""), "ready is cacheable");
  });

  await check("S03", "Security headers on the sign-in page", async () => {
    const response = await fetch(`${origin}/login`);
    const csp = response.headers.get("content-security-policy") ?? "";
    expect(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/.test(csp), "CSP has no script nonce");
    expect(csp.includes("frame-ancestors 'none'"), "CSP allows framing");
    expect(response.headers.get("x-frame-options") === "DENY", "X-Frame-Options is not DENY");
    expect(response.headers.get("x-content-type-options") === "nosniff", "nosniff missing");
    expect(response.headers.get("referrer-policy") === "no-referrer", "Referrer-Policy missing");
    const hsts = response.headers.get("strict-transport-security");
    expect(https ? hsts !== null : true, "HSTS missing on an HTTPS origin");
    return https ? "HSTS present" : "HSTS not expected on an http origin (local only)";
  });

  await check("S04", "Anonymous access is refused", async () => {
    const api = await fetch(`${origin}/api/comments`);
    expect(api.status === 401, `anonymous API read returned ${api.status}`);
    const page = await fetch(`${origin}/queue`, { redirect: "manual" });
    const location = page.headers.get("location") ?? "";
    expect(page.status >= 300 && page.status < 400 && location.includes("/login"), "no redirect");
    return `API 401; /queue redirects to sign-in (${page.status})`;
  });

  await check("S05", "Moderator signs in with a protected session cookie", async () => {
    const response = await session.signIn(email, password);
    expect(response.status === 200, `sign-in returned ${response.status}`);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(/HttpOnly/i.test(cookie), "cookie is not HttpOnly");
    expect(/SameSite=(Lax|Strict)/i.test(cookie), "cookie has no SameSite");
    expect(/Secure/i.test(cookie), "cookie is not Secure");
    expect(session.signedIn, "no session cookie was set");
  });

  await check("S06", "A mutation without the CSRF token is refused", async () => {
    const response = await session.post("/api/classify", { rerun: false }, { csrf: false });
    expect(response.status === 403, `classify without CSRF returned ${response.status}`);
  });

  await check("S07", "Another business ID is refused", async () => {
    const response = await session.get(`/api/comments?businessId=${randomUUID()}`);
    expect(response.status === 403, `cross-business read returned ${response.status}`);
  });

  await check("S08", "Starting state: no comments loaded", async () => {
    const comments = await session.comments();
    expect(comments.length === 0, `expected a fresh database, found ${comments.length} comments`);
  });

  if (invalidOrigin) {
    await check("S09", "An invalid seed fixture is rejected and nothing is stored", async () => {
      const invalid = new Session(invalidOrigin);
      const signIn = await invalid.signIn(email, password);
      expect(
        signIn.status === 200,
        `sign-in on the invalid-fixture instance returned ${signIn.status}`,
      );
      const response = await invalid.post("/api/seed", {});
      const body = (await response.json()) as { error?: { details?: unknown[] } };
      expect(response.status === 422, `invalid seed returned ${response.status}`);
      expect((body.error?.details?.length ?? 0) > 0, "no field errors returned");
      expect((await session.comments()).length === 0, "comments were stored");
      return `422 with ${body.error?.details?.length} field errors; 0 comments stored`;
    });
  } else {
    results.push({
      id: "S09",
      title: "An invalid seed fixture is rejected and nothing is stored",
      status: "NOT RUN",
      detail: "set INVALID_SEED_ORIGIN to an instance started with an invalid fixture",
    });
  }

  await check("S10", "The synthetic fixture loads", async () => {
    const response = await session.post("/api/seed", {});
    const body = (await response.json()) as { fixtureId: string; created: number };
    expect(response.status === 200, `seed returned ${response.status}`);
    expect(body.created === fixture.comments.length, `created ${body.created}`);
    expect(body.fixtureId === fixture.fixtureId, "fixture ID differs");
    return `fixture ${body.fixtureId}, ${body.created} comments`;
  });

  await check("S11", "Loading the fixture again adds nothing", async () => {
    const response = await session.post("/api/seed", {});
    const body = (await response.json()) as { created: number; existing: number };
    expect(response.status === 200, `second seed returned ${response.status}`);
    expect(body.created === 0, `second load created ${body.created}`);
    expect((await session.comments()).length === fixture.comments.length, "comment count changed");
    return `created 0, existing ${body.existing}`;
  });

  await check("S12", "Classifying with an empty word list queues nothing", async () => {
    const response = await session.post("/api/classify", { rerun: false });
    const body = (await response.json()) as { processed: number; reason?: string };
    expect(response.status === 200, `classify returned ${response.status}`);
    expect(body.reason === "no_active_entries", "no empty-list reason returned");
    const comments = await session.comments();
    expect(
      comments.every((comment) => comment.status === "received"),
      "a comment changed status",
    );
    return `reason ${body.reason}, processed ${body.processed}`;
  });

  await check("S13", "A duplicate word-list entry is rejected", async () => {
    const response = await session.post("/api/word-list", {
      baseVersion: null,
      idempotencyKey: randomUUID(),
      entries: [
        { value: "scam", active: true },
        { value: "SCAM ", active: true },
      ],
    });
    const body = (await response.json()) as { error?: { details?: { field: string }[] } };
    expect(response.status === 422, `duplicate list returned ${response.status}`);
    const fields = body.error?.details?.map((detail) => detail.field) ?? [];
    expect(fields.includes("entries.1.value"), `errors were on ${fields.join(", ")}`);
  });

  await check("S14", "Word list version 1 saves", async () => {
    const response = await session.post("/api/word-list", {
      baseVersion: null,
      idempotencyKey: randomUUID(),
      entries: WORD_LIST.map((value) => ({ value, active: true })),
    });
    const body = (await response.json()) as { version: number };
    expect(response.status === 200, `save returned ${response.status}`);
    wordListVersion = body.version;
    expect(wordListVersion === 1, `saved version ${wordListVersion}`);
    return `version ${wordListVersion}, ${WORD_LIST.length} entries`;
  });

  await check("S15", "Classification flags exactly the expected comments", async () => {
    const response = await session.post("/api/classify", { rerun: false });
    const body = (await response.json()) as {
      wordListVersion: number;
      processed: number;
      flagged: number;
      failed: number;
    };
    expect(response.status === 200, `classify returned ${response.status}`);
    expect(body.processed === fixture.comments.length, `processed ${body.processed}`);
    expect(body.failed === 0, `${body.failed} failed`);
    for (const comment of await session.comments()) bySeedId.set(comment.seedCommentId, comment);
    const flagged = [...bySeedId.values()]
      .filter((comment) => comment.classification?.status === "flagged")
      .map((comment) => comment.seedCommentId)
      .sort();
    expect(
      JSON.stringify(flagged) === JSON.stringify(EXPECTED_FLAGGED),
      `flagged ${flagged.join(", ")}`,
    );
    return `word list v${body.wordListVersion}: ${body.flagged} flagged of ${body.processed}`;
  });

  await check("S16", "Hand-checked matches and positions on three comments", async () => {
    for (const [seedId, expected] of Object.entries(HAND_CHECKED)) {
      const comment = bySeedId.get(seedId);
      expect(comment?.classification !== null && comment !== undefined, `${seedId} missing`);
      const matches = comment.classification?.matches ?? [];
      expect(JSON.stringify(matches) === JSON.stringify(expected), `${seedId} matches differ`);
      for (const match of matches) {
        const found = comment.text.slice(match.start, match.end).toLowerCase();
        expect(found === match.entry.toLowerCase(), `${seedId} offsets do not cover the entry`);
      }
    }
    return Object.entries(HAND_CHECKED)
      .map(([seedId, list]) => `${seedId} ${list.map((m) => `[${m.start},${m.end})`).join(" ")}`)
      .join("; ");
  });

  await check("S17", "Unflagged comments stay classified and are not queued", async () => {
    expect(bySeedId.size === fixture.comments.length, `only ${bySeedId.size} comments classified`);
    for (const comment of bySeedId.values()) {
      const flagged = EXPECTED_FLAGGED.includes(comment.seedCommentId);
      const want = flagged ? "queued" : "classified";
      expect(comment.status === want, `${comment.seedCommentId} is ${comment.status}`);
      if (!flagged) expect(comment.classification?.matches.length === 0, "unflagged with matches");
    }
    return `no-match example c-006 has ${bySeedId.get("c-006")?.classification?.matches.length} matches`;
  });

  await check("S18", "Hide decision is recorded in the preview", async () => {
    const comment = bySeedId.get("c-002");
    expect(comment !== undefined, "c-002 missing");
    const card = cardFor(await session.page("/queue?view=queued"), comment.id);
    const response = await session.post("/api/decisions", {
      commentId: comment.id,
      action: "hide",
      classificationId: card.classificationId,
      lastDecisionId: card.lastDecisionId,
      reason: "synthetic: staging smoke",
      idempotencyKey: randomUUID(),
    });
    const body = (await response.json()) as { decisionId: string; effective: string };
    expect(response.status === 200, `hide returned ${response.status}`);
    expect(body.effective === "hidden", `effective ${body.effective}`);
    firstDecisionId = body.decisionId;
  });

  await check("S19", "A stale decision is refused with 409 and changes nothing", async () => {
    const comment = bySeedId.get("c-002");
    expect(comment !== undefined && firstDecisionId !== "", "no earlier decision");
    const stale = cardFor(await session.page("/queue?view=decided"), comment.id);
    const response = await session.post("/api/decisions", {
      commentId: comment.id,
      action: "unhide",
      classificationId: stale.classificationId,
      lastDecisionId: null,
      reason: "synthetic: stale attempt",
      idempotencyKey: randomUUID(),
    });
    expect(response.status === 409, `stale decision returned ${response.status}`);
    const after = cardFor(await session.page("/queue?view=decided"), comment.id);
    expect(after.lastDecisionId === firstDecisionId, "the last decision changed");
  });

  results.push({
    id: "S20",
    title: "The worker cannot decide",
    status: "INFO",
    detail:
      "not reachable over HTTP by design (the worker has no sign-in); covered by tests/integration/permissions/route-guard.test.ts",
  });

  await check("S21", "Audit trail holds every action from this run", async () => {
    let html = "";
    for (let page = 1; page <= 5; page += 1) html += await session.page(`/audit?page=${page}`);
    const missing = AUDIT_ACTIONS.filter((action) => !html.includes(`>${action}<`));
    expect(missing.length === 0, `missing ${missing.join(", ")}`);
    return AUDIT_ACTIONS.join(", ");
  });

  await check("S22", "Screens say preview only, with no live-platform claim", async () => {
    const html = await session.page("/queue?view=decided");
    expect(/not connected to Meta/.test(html), "preview notice missing");
    expect(!/\b(published|synced|removed from (Facebook|Instagram))\b/i.test(html), "live wording");
  });

  await check("S23", "Signing out ends the session on the server", async () => {
    const before = await session.get("/api/comments");
    expect(before.status === 200, "session not valid before sign-out");
    const response = await session.post("/api/auth/logout", {});
    expect(response.status === 200, `logout returned ${response.status}`);
    const after = await session.get("/api/comments");
    expect(after.status === 401, `old cookie returned ${after.status}`);
  });

  if (serverLog) {
    await check(
      "S24",
      "Server log holds no comment text, labels, entries or password",
      async () => {
        const log = readFileSync(serverLog, "utf8");
        const secrets = [
          ...fixture.comments.flatMap((comment) => [comment.text, comment.authorLabel]),
          ...WORD_LIST.filter((entry) => entry.includes(" ") || /[^ -~]/.test(entry)),
          password,
        ];
        const leaked = secrets.filter((value) => log.includes(value)).length;
        expect(leaked === 0, `${leaked} forbidden values found in the log`);
        return `${log.split("\n").length - 1} log lines scanned for ${secrets.length} values`;
      },
    );
  } else {
    results.push({
      id: "S24",
      title: "Server log holds no comment text, labels, entries or password",
      status: "NOT RUN",
      detail: "set SMOKE_SERVER_LOG to a copy of the server's stdout",
    });
  }

  const stamp = new Date().toISOString();
  console.log(`staging smoke ${stamp} against ${origin}`);
  console.log(`fixture ${fixture.fixtureId}; word list version ${wordListVersion ?? "none"}`);
  for (const result of results) {
    console.log(
      `${result.status.padEnd(7)} ${result.id} ${result.title}${result.detail ? ` — ${result.detail}` : ""}`,
    );
  }
  const failed = results.filter((result) => result.status === "FAIL").length;
  console.log(`${results.length} checks, ${failed} failed`);
  process.exitCode = failed > 0 ? 1 : 0;
}

void main();
