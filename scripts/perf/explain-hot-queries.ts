import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { listAuditEntries } from "@/server/audit";
import { moderatorActor } from "@/server/auth/actor";
import { listComments } from "@/server/comments";
import {
  loadModerationContext,
  getModerationState,
  listModerationQueue,
} from "@/server/moderation";
import { getActiveWordList } from "@/server/word-list";
import { disposableDatabaseUrl } from "./disposable";

// Captures the SQL that each hot read actually sends, then runs EXPLAIN (ANALYZE, BUFFERS) on it
// with the same parameters. Prints one summary line per statement and writes full plans to --out.

interface Captured {
  operation: string;
  query: string;
  params: unknown[];
}

class Rollback extends Error {}

async function main() {
  const { values } = parseArgs({
    options: { out: { type: "string" }, "no-seqscan": { type: "boolean" } },
  });
  const url = disposableDatabaseUrl();
  const captured: Captured[] = [];
  let operation = "";
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
    log: [{ emit: "event", level: "query" }],
  });
  db.$on("query", (event) => {
    if (operation !== "" && /^\s*SELECT/i.test(event.query)) {
      captured.push({
        operation,
        query: event.query,
        params: JSON.parse(event.params) as unknown[],
      });
    }
  });

  const moderator = await db.moderator.findFirstOrThrow({ select: { id: true, businessId: true } });
  const actor = moderatorActor(moderator.id, moderator.businessId);
  const busiest = await db.comment.findFirstOrThrow({
    where: { businessId: actor.businessId, decisions: { some: {} } },
    orderBy: { decisions: { _count: "desc" } },
    select: { id: true },
  });
  const deepPage = new URLSearchParams({ page: "5" });

  const operations: Array<[string, () => Promise<unknown>]> = [
    ["comments page 1", () => listComments(db, actor, new URLSearchParams())],
    ["comments page 5", () => listComments(db, actor, deepPage)],
    ["queue: queued", () => listModerationQueue(db, actor, "queued", new URLSearchParams())],
    ["queue: decided", () => listModerationQueue(db, actor, "decided", new URLSearchParams())],
    ["queue: appealed", () => listModerationQueue(db, actor, "appealed", new URLSearchParams())],
    ["history of one comment", () => getModerationState(db, actor, busiest.id)],
    ["active word list", () => getActiveWordList(db, actor)],
    ["audit page 1", () => listAuditEntries(db, actor, new URLSearchParams())],
    ["audit page 5", () => listAuditEntries(db, actor, deepPage)],
    [
      "decision context (locked read)",
      () =>
        db
          .$transaction(async (tx) => {
            await loadModerationContext(tx, actor.businessId, busiest.id);
            throw new Rollback();
          })
          .catch((error: unknown) => {
            if (!(error instanceof Rollback)) throw error;
          }),
    ],
    [
      "classification run selection (re-run all)",
      () =>
        db.comment.findMany({
          where: { businessId: actor.businessId },
          select: {
            id: true,
            text: true,
            status: true,
            classifications: { where: { wordListVersion: 1 }, select: { id: true } },
          },
          orderBy: [{ postedAt: "asc" }, { id: "asc" }],
        }),
    ],
  ];
  for (const [name, run] of operations) {
    operation = name;
    await run();
  }
  await db.$disconnect();

  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query("ANALYZE");
  // With sequential scans priced out, a statement that still scans sequentially has no usable index.
  if (values["no-seqscan"]) await client.query("SET enable_seqscan = off");
  const sizes = await client.query<{ relname: string; rows: string }>(
    `SELECT relname, reltuples::bigint AS rows FROM pg_class
     WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND relname <> '_prisma_migrations'
     ORDER BY relname`,
  );
  const full: string[] = [];
  const summary: string[] = [];
  for (const [index, statement] of captured.entries()) {
    const sql = statement.query.replace(/\s+FOR UPDATE\s*$/i, "");
    const result = await client.query<{ "QUERY PLAN": string }>(
      `EXPLAIN (ANALYZE, BUFFERS) ${sql}`,
      statement.params,
    );
    const plan = result.rows.map((row) => row["QUERY PLAN"]);
    const scans = plan
      .map((line) =>
        line.match(
          /(Seq Scan|Index Only Scan|Index Scan|Bitmap Index Scan)(?: Backward)? (?:using (\S+) )?on "?(\w+)"?/,
        ),
      )
      .filter((match): match is RegExpMatchArray => match !== null)
      .map((match) => `${match[1]}${match[2] ? ` ${match[2]}` : ""} on ${match[3]}`);
    const execution =
      plan.find((line) => line.startsWith("Execution Time"))?.replace("Execution Time: ", "") ?? "";
    summary.push(`${statement.operation} #${index + 1}\t${execution}\t${scans.join("; ")}`);
    full.push(`-- ${statement.operation} #${index + 1}\n${sql}\n${plan.join("\n")}\n`);
  }
  await client.end();

  console.log(sizes.rows.map((row) => `${row.relname}=${row.rows}`).join(" "));
  console.log(summary.join("\n"));
  if (values.out) writeFileSync(values.out, full.join("\n"));
}

main().catch((error: unknown) => {
  console.error("explain-hot-queries failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
