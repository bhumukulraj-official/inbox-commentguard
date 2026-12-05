import { readFileSync, readdirSync, statSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as appealsRoute } from "@/app/api/appeals/route";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { POST as classifyRoute } from "@/app/api/classify/route";
import { GET as commentsRoute } from "@/app/api/comments/route";
import { POST as decisionsRoute } from "@/app/api/decisions/route";
import { GET as liveRoute } from "@/app/api/health/live/route";
import { GET as readyRoute } from "@/app/api/health/ready/route";
import { POST as seedRoute } from "@/app/api/seed/route";
import { GET as wordListGet, POST as wordListPost } from "@/app/api/word-list/route";
import { setLogSink } from "@/server/log";
import { resetDatabase } from "../helpers";
import { TEST_PASSWORD, apiRequest, readJson } from "../auth-helpers";
import { key, populatedBusiness } from "./setup";

type Route = (request: ReturnType<typeof apiRequest>) => Promise<Response>;

const fixture = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8")) as {
  comments: Array<{ text: string; authorLabel: string }>;
};

const FORBIDDEN_IN_PAYLOAD = [
  /\$argon2/,
  /passwordHash/i,
  /SESSION_SECRET/,
  /integration-test-session-secret/,
  /DATABASE_URL/,
  /postgres(ql)?:\/\//,
  /(\n|\\n)\s+at\s/,
  /\bSELECT\b.*\bFROM\b/,
  /\bINSERT INTO\b/,
  /PrismaClient|prisma\./i,
];

function assertClean(label: string, text: string) {
  for (const pattern of FORBIDDEN_IN_PAYLOAD)
    expect(text, `${label}: ${pattern}`).not.toMatch(pattern);
}

function isEnvelope(body: Record<string, unknown>) {
  const error = body.error as Record<string, unknown> | undefined;
  return (
    typeof error?.code === "string" &&
    typeof error.message === "string" &&
    typeof error.requestId === "string"
  );
}

let logLines: string[] = [];
let restoreSink: ReturnType<typeof setLogSink> | null = null;
const previousLevel = process.env.LOG_LEVEL;

beforeEach(async () => {
  await resetDatabase();
  logLines = [];
  process.env.LOG_LEVEL = "debug";
  restoreSink = setLogSink((line) => logLines.push(line));
});

afterEach(() => {
  if (restoreSink) setLogSink(restoreSink);
  process.env.LOG_LEVEL = previousLevel;
  vi.restoreAllMocks();
});

describe("malformed and hostile input (§S1 validation, standard envelope)", () => {
  it("rejects invalid JSON, the wrong content type, an oversize body and wrong types with an envelope", async () => {
    const a = await populatedBusiness("Brand A");
    const auth = { method: "POST", token: a.token, csrf: a.csrf };
    const cases: Array<[string, Route, ReturnType<typeof apiRequest>, number]> = [
      [
        "invalid JSON",
        seedRoute,
        apiRequest("/api/seed", {
          ...auth,
          rawBody: "{",
          headers: { "content-type": "application/json" },
        }),
        422,
      ],
      [
        "text/plain body",
        seedRoute,
        apiRequest("/api/seed", {
          ...auth,
          rawBody: "{}",
          headers: { "content-type": "text/plain" },
        }),
        422,
      ],
      [
        "oversize body",
        wordListPost,
        apiRequest("/api/word-list", { ...auth, body: { pad: "x".repeat(70_000) } }),
        413,
      ],
      [
        "wrong types",
        classifyRoute,
        apiRequest("/api/classify", { ...auth, body: { rerun: "yes" } }),
        422,
      ],
      [
        "array body",
        decisionsRoute,
        apiRequest("/api/decisions", { ...auth, body: [1, 2, 3] }),
        422,
      ],
      [
        "huge ID string",
        decisionsRoute,
        apiRequest("/api/decisions", {
          ...auth,
          body: {
            commentId: "9".repeat(10_000),
            action: "hide",
            classificationId: "x",
            lastDecisionId: null,
            idempotencyKey: key(),
          },
        }),
        422,
      ],
      [
        "unknown action",
        appealsRoute,
        apiRequest("/api/appeals", { ...auth, body: { action: "delete" } }),
        422,
      ],
      [
        "unexpected field",
        seedRoute,
        apiRequest("/api/seed", { ...auth, body: { path: "/etc/passwd" } }),
        422,
      ],
    ];
    for (const [name, route, request, status] of cases) {
      const response = await route(request);
      const body = await readJson(response);
      expect(response.status, name).toBe(status);
      expect(isEnvelope(body), name).toBe(true);
      assertClean(name, JSON.stringify(body));
    }
  });

  it("treats SQL metacharacters in every text field as plain data", async () => {
    const a = await populatedBusiness("Brand A");
    const sql = `'; DROP TABLE "Comment"; -- " OR 1=1 /*`;
    const save = await wordListPost(
      apiRequest("/api/word-list", {
        method: "POST",
        token: a.token,
        csrf: a.csrf,
        body: {
          baseVersion: a.list.version,
          idempotencyKey: key(),
          entries: [{ value: sql, active: true }],
        },
      }),
    );
    expect(save.status).toBe(200);
    const read = await wordListGet(apiRequest("/api/word-list", { token: a.token }));
    expect(JSON.stringify(await readJson(read))).toContain("DROP TABLE");

    const decision = await decisionsRoute(
      apiRequest("/api/decisions", {
        method: "POST",
        token: a.token,
        csrf: a.csrf,
        body: {
          commentId: a.comment.id,
          action: "unhide",
          classificationId: a.classification.id,
          lastDecisionId: a.decisionId,
          reason: sql,
          idempotencyKey: key(),
        },
      }),
    );
    expect(decision.status).toBeLessThan(500);
    const search = await commentsRoute(
      apiRequest(
        `/api/comments?page=${encodeURIComponent(sql)}&pageSize=${encodeURIComponent(sql)}`,
        {
          token: a.token,
        },
      ),
    );
    expect(search.status).toBe(200);
    const comments = await commentsRoute(apiRequest("/api/comments", { token: a.token }));
    expect((await readJson(comments)).total).toBe(12);
  });

  it("caps negative, zero and huge page numbers instead of failing (§S1 abuse limits)", async () => {
    const a = await populatedBusiness("Brand A");
    for (const query of [
      "page=-5",
      "page=0",
      "pageSize=-1",
      "pageSize=999999999",
      "page=99999999999",
    ]) {
      const response = await commentsRoute(
        apiRequest(`/api/comments?${query}`, { token: a.token }),
      );
      expect(response.status, query).toBeLessThan(500);
      if (response.status === 200) {
        const body = await readJson(response);
        expect(Number(body.page), query).toBeGreaterThanOrEqual(1);
        expect(Number(body.pageSize), query).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("payloads, cookies and sessions (§S1, ADR-003)", () => {
  it("no response from any route carries a password hash, secret, connection string, stack trace or SQL", async () => {
    const a = await populatedBusiness("Brand A");
    const authed = { token: a.token, csrf: a.csrf };
    const responses: Array<[string, Response]> = [
      ["comments", await commentsRoute(apiRequest("/api/comments", authed))],
      ["word list", await wordListGet(apiRequest("/api/word-list", authed))],
      ["word list 404", await wordListGet(apiRequest("/api/word-list?version=77", authed))],
      [
        "classify",
        await classifyRoute(
          apiRequest("/api/classify", { ...authed, method: "POST", body: { rerun: false } }),
        ),
      ],
      ["seed", await seedRoute(apiRequest("/api/seed", { ...authed, method: "POST", body: {} }))],
      [
        "stale decision",
        await decisionsRoute(
          apiRequest("/api/decisions", {
            ...authed,
            method: "POST",
            body: {
              commentId: a.comment.id,
              action: "unhide",
              classificationId: a.classification.id,
              lastDecisionId: null,
              idempotencyKey: key(),
            },
          }),
        ),
      ],
      ["live", await liveRoute()],
      ["ready", await readyRoute()],
      [
        "bad login",
        await loginRoute(
          apiRequest("/api/auth/login", {
            method: "POST",
            body: { email: "branda@example.test", password: "wrong-password-000" },
          }),
        ),
      ],
    ];
    for (const [name, response] of responses) {
      assertClean(name, await response.text());
      assertClean(`${name} headers`, JSON.stringify([...response.headers.entries()]));
    }
  });

  it("login gives one generic message, sets a hardened cookie and the cookie stops working after logout", async () => {
    const a = await populatedBusiness("Brand A");
    const wrong = await loginRoute(
      apiRequest("/api/auth/login", {
        method: "POST",
        body: { email: "branda@example.test", password: "wrong-password-000" },
      }),
    );
    const unknown = await loginRoute(
      apiRequest("/api/auth/login", {
        method: "POST",
        body: { email: "nobody@example.test", password: "wrong-password-000" },
      }),
    );
    expect(wrong.status).toBe(unknown.status);
    expect((await readJson(wrong)).error).toMatchObject({
      message: ((await readJson(unknown)).error as { message: string }).message,
    });

    const ok = await loginRoute(
      apiRequest("/api/auth/login", {
        method: "POST",
        body: { email: "branda@example.test", password: TEST_PASSWORD },
      }),
    );
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Path=\//i);

    const out = await logoutRoute(
      apiRequest("/api/auth/logout", { method: "POST", token: a.token, csrf: a.csrf, body: {} }),
    );
    expect(out.status).toBe(200);
    const after = await commentsRoute(apiRequest("/api/comments", { token: a.token }));
    expect(after.status).toBe(401);
  });

  it("login is rate limited after repeated failures with the standard envelope", async () => {
    await populatedBusiness("Brand A");
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await loginRoute(
        apiRequest("/api/auth/login", {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.53" },
          body: { email: "branda@example.test", password: `wrong-password-${attempt}00` },
        }),
      );
      statuses.push(response.status);
      if (response.status === 429) expect(isEnvelope(await readJson(response))).toBe(true);
    }
    expect(statuses).toContain(429);
  });

  it("write endpoints are rate limited for a burst from one session (§S1 abuse limits)", async () => {
    const a = await populatedBusiness("Brand A");
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const response = await classifyRoute(
        apiRequest("/api/classify", {
          method: "POST",
          token: a.token,
          csrf: a.csrf,
          body: { rerun: false },
        }),
      );
      statuses.push(response.status);
      if (response.status === 429) {
        expect(isEnvelope(await readJson(response))).toBe(true);
        break;
      }
    }
    expect(statuses, "no 429 after 200 rapid writes").toContain(429);
  });
});

describe("logs and outbound traffic (§S3, CG-X-SC2)", () => {
  it("logs from a full set of flows hold no comment text, author labels, reasons or credentials", async () => {
    const a = await populatedBusiness("Brand A");
    const authed = { token: a.token, csrf: a.csrf };
    await commentsRoute(apiRequest("/api/comments", authed));
    await classifyRoute(
      apiRequest("/api/classify", { ...authed, method: "POST", body: { rerun: true } }),
    );
    await decisionsRoute(
      apiRequest("/api/decisions", {
        ...authed,
        method: "POST",
        body: {
          commentId: a.comment.id,
          action: "hide",
          classificationId: a.classification.id,
          lastDecisionId: null,
          reason: "a logged reason?",
          idempotencyKey: key(),
        },
      }),
    );
    await seedRoute(
      apiRequest("/api/seed", { ...authed, method: "POST", body: { businessId: "x" } }),
    );
    await loginRoute(
      apiRequest("/api/auth/login", {
        method: "POST",
        body: { email: "branda@example.test", password: "wrong-password-000" },
      }),
    );
    await wordListPost(
      apiRequest("/api/word-list", {
        ...authed,
        method: "POST",
        body: { pad: "x".repeat(70_000) },
      }),
    );

    expect(logLines.length).toBeGreaterThan(0);
    const logs = logLines.join("\n");
    for (const comment of fixture.comments) {
      expect(logs).not.toContain(comment.text);
      expect(logs).not.toContain(comment.authorLabel);
    }
    for (const secret of [
      "a logged reason?",
      "wrong-password-000",
      "Brand A synthetic hide reason",
      a.token,
      TEST_PASSWORD,
    ]) {
      expect(logs).not.toContain(secret);
    }
    assertClean("logs", logs);
  });

  it("no flow opens a connection to any host other than the database", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const httpSpy = vi.spyOn(http, "request");
    const httpsSpy = vi.spyOn(https, "request");
    const connectSpy = vi.spyOn(net.Socket.prototype, "connect");
    const a = await populatedBusiness("Brand A");
    const authed = { token: a.token, csrf: a.csrf };
    await commentsRoute(apiRequest("/api/comments", authed));
    await classifyRoute(
      apiRequest("/api/classify", { ...authed, method: "POST", body: { rerun: true } }),
    );
    await decisionsRoute(
      apiRequest("/api/decisions", {
        ...authed,
        method: "POST",
        body: {
          commentId: a.comment.id,
          action: "unhide",
          classificationId: a.classification.id,
          lastDecisionId: a.decisionId,
          idempotencyKey: key(),
        },
      }),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(httpSpy).not.toHaveBeenCalled();
    expect(httpsSpy).not.toHaveBeenCalled();
    const database = new URL(process.env.DATABASE_URL ?? "");
    for (const call of connectSpy.mock.calls) {
      const target = call[0] as { host?: string; port?: number } | number | string;
      const host = typeof target === "object" ? target.host : call[1];
      if (host !== undefined) expect([database.hostname, "localhost"]).toContain(String(host));
    }
  });

  it("source contains no social-platform host, token variable or HTTP client call (CG-X-SC2)", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (full.includes(`${path.sep}generated${path.sep}`)) continue;
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(name)) files.push(full);
      }
    };
    walk("src");
    expect(files.length).toBeGreaterThan(20);
    const patterns = [
      /graph\.facebook\.com/i,
      /graph\.instagram\.com/i,
      /api\.twitter\.com|api\.x\.com/i,
      /(META|FACEBOOK|INSTAGRAM)_(APP|ACCESS|PAGE)_?(ID|SECRET|TOKEN)/,
      /access_token/i,
      /\bfetch\(\s*["'`]https?:/,
      /from ["']node:https?["']/,
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const pattern of patterns) expect(source, `${file}: ${pattern}`).not.toMatch(pattern);
    }
  });
});
