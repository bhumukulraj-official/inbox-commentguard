import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { csrfTokenFor } from "@/server/auth/session";
import { PERF_EMAIL, PERF_PASSWORD, disposableDatabaseUrl } from "./disposable";

// A small load smoke against a running `next start` on the perf database: one moderator, at most
// four requests in flight. Writes stay under the 120-per-minute write limit (src/server/auth/rate-limit.ts).

interface Timing {
  name: string;
  ms: number[];
  statuses: Record<number, number>;
}

function percentile(sorted: number[], fraction: number): number {
  if (sorted.length === 0) return Number.NaN;
  const index = Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1);
  return sorted[Math.max(index, 0)] ?? Number.NaN;
}

async function timed(timing: Timing, request: () => Promise<Response>): Promise<void> {
  const started = performance.now();
  const response = await request();
  await response.arrayBuffer();
  timing.ms.push(performance.now() - started);
  timing.statuses[response.status] = (timing.statuses[response.status] ?? 0) + 1;
}

async function inParallel<T>(items: T[], width: number, work: (item: T) => Promise<unknown>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: width }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
    }),
  );
}

async function main() {
  const { values } = parseArgs({
    options: {
      "page-requests": { type: "string" },
      decisions: { type: "string" },
      "classify-runs": { type: "string" },
      concurrency: { type: "string" },
    },
  });
  const pageRequests = Number(values["page-requests"] ?? 40);
  const decisionCount = Number(values.decisions ?? 30);
  const classifyRuns = Number(values["classify-runs"] ?? 3);
  const width = Number(values.concurrency ?? 4);
  const origin = process.env.APP_ORIGIN ?? "";
  const database = new Client({ connectionString: disposableDatabaseUrl() });
  await database.connect();

  const login = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ email: PERF_EMAIL, password: PERF_PASSWORD }),
  });
  const token = /cg_session=([^;]+)/.exec(login.headers.get("set-cookie") ?? "")?.[1];
  if (!login.ok || !token) throw new Error(`login failed with ${login.status}`);
  const headers = {
    cookie: `cg_session=${token}`,
    origin,
    "content-type": "application/json",
    "x-csrf-token": csrfTokenFor(token),
  };
  const get = (path: string) => () => fetch(`${origin}${path}`, { headers });
  const post = (path: string, body: unknown) => () =>
    fetch(`${origin}${path}`, { method: "POST", headers, body: JSON.stringify(body) });

  const timings: Timing[] = [];
  const timing = (name: string) => {
    const created: Timing = { name, ms: [], statuses: {} };
    timings.push(created);
    return created;
  };

  for (const path of ["/queue?view=queued", "/queue?view=decided", "/comments"]) {
    await fetch(`${origin}${path}`, { headers });
    const page = timing(`GET ${path} (page HTML)`);
    await inParallel(
      Array.from({ length: pageRequests }, (_, index) => index),
      width,
      () => timed(page, get(path)),
    );
  }

  const queued = await database.query<{ id: string; classificationId: string }>(
    `SELECT c.id, (SELECT k.id FROM "Classification" k WHERE k."commentId" = c.id
                   ORDER BY k."wordListVersion" DESC LIMIT 1) AS "classificationId"
     FROM "Comment" c WHERE c.status = 'queued' ORDER BY c."postedAt" LIMIT $1`,
    [decisionCount],
  );
  const decide = timing("POST /api/decisions (allow)");
  await inParallel(queued.rows, Math.min(width, 3), (comment) =>
    timed(
      decide,
      post("/api/decisions", {
        commentId: comment.id,
        action: "allow",
        classificationId: comment.classificationId,
        lastDecisionId: null,
        idempotencyKey: randomUUID(),
      }),
    ),
  );

  const save = timing("POST /api/word-list (save 200 entries)");
  const classify = timing("POST /api/classify (re-run all)");
  for (let run = 0; run < classifyRuns; run += 1) {
    const active = await database.query<{ version: number }>(
      `SELECT version FROM "WordList" WHERE status = 'active'`,
    );
    const entries = await database.query<{ value: string }>(
      `SELECT e.value FROM "WordEntry" e JOIN "WordList" l ON l.id = e."wordListId"
       WHERE l.status = 'active' AND e.active ORDER BY e.value`,
    );
    const next = entries.rows.map(({ value }, index) => ({
      value: index === 0 ? `${value.replace(/ v\d+$/, "")} v${run + 2}` : value,
      active: true,
    }));
    await timed(
      save,
      post("/api/word-list", {
        baseVersion: active.rows[0]?.version ?? null,
        idempotencyKey: randomUUID(),
        entries: next,
      }),
    );
    await timed(classify, post("/api/classify", { rerun: true }));
  }

  const counts = await database.query<{ comments: string; classifications: string }>(
    `SELECT (SELECT count(*) FROM "Comment") AS comments, (SELECT count(*) FROM "Classification") AS classifications`,
  );
  await database.end();

  console.log(
    `comments=${counts.rows[0]?.comments} classifications=${counts.rows[0]?.classifications}`,
  );
  console.log("operation\tn\tp50 ms\tp95 ms\tmax ms\tstatuses");
  for (const { name, ms, statuses } of timings) {
    const sorted = [...ms].sort((a, b) => a - b);
    console.log(
      [
        name,
        sorted.length,
        percentile(sorted, 0.5).toFixed(0),
        percentile(sorted, 0.95).toFixed(0),
        (sorted.at(-1) ?? Number.NaN).toFixed(0),
        JSON.stringify(statuses),
      ].join("\t"),
    );
  }
}

main().catch((error: unknown) => {
  console.error("load-smoke failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
