import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { z } from "zod";

// Read-only checks on a restored CommentGuard database (prompt 71). Prints counts, IDs, versions
// and statuses only, never comment text, author labels, matched text, reasons or credentials.
// The URL comes from RESTORE_DATABASE_URL rather than an argument so it stays out of `ps` output.

const COUNTED_TABLES = [
  "Business",
  "Moderator",
  "Comment",
  "WordList",
  "WordEntry",
  "Classification",
  "ModerationDecision",
  "Appeal",
  "AuditEntry",
  "IdempotencyKey",
  "Session",
] as const;

const UNIQUE_INDEXES = [
  "Comment_businessId_seedCommentId_key",
  "WordList_businessId_version_key",
  "WordList_one_active_per_business",
  "WordEntry_wordListId_normalised_value_key",
  "Classification_commentId_wordListVersion_key",
  "Appeal_one_open_per_comment",
  "IdempotencyKey_businessId_actor_scope_key_key",
  "Moderator_email_key",
  "Session_tokenHash_key",
];

const APPEND_ONLY_TRIGGERS = [
  { table: "AuditEntry", trigger: "AuditEntry_append_only" },
  { table: "ModerationDecision", trigger: "ModerationDecision_append_only" },
];

const FOREIGN_KEYS = [
  "Classification_commentId_fkey",
  "Classification_wordListId_fkey",
  "ModerationDecision_classificationId_fkey",
  "ModerationDecision_commentId_fkey",
  "ModerationDecision_appealId_fkey",
  "Appeal_commentId_fkey",
  "WordEntry_wordListId_fkey",
  "AuditEntry_businessId_fkey",
];

const ORPHANS = [
  {
    name: "decisions referencing a missing classification",
    sql: `SELECT count(*)::int AS n FROM "ModerationDecision" d
          LEFT JOIN "Classification" c ON c.id = d."classificationId" WHERE c.id IS NULL`,
  },
  {
    name: "decisions referencing a missing comment",
    sql: `SELECT count(*)::int AS n FROM "ModerationDecision" d
          LEFT JOIN "Comment" c ON c.id = d."commentId" WHERE c.id IS NULL`,
  },
  {
    name: "classifications referencing a missing comment or word list",
    sql: `SELECT count(*)::int AS n FROM "Classification" k
          LEFT JOIN "Comment" c ON c.id = k."commentId"
          LEFT JOIN "WordList" w ON w.id = k."wordListId" WHERE c.id IS NULL OR w.id IS NULL`,
  },
  {
    name: "classifications whose version differs from their word list",
    sql: `SELECT count(*)::int AS n FROM "Classification" k
          JOIN "WordList" w ON w.id = k."wordListId" WHERE w.version <> k."wordListVersion"`,
  },
];

export interface VerifyCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface VerifyReport {
  ok: boolean;
  counts: Record<string, number>;
  migrations: string[];
  checks: VerifyCheck[];
}

const countRow = z.object({ n: z.number() });

async function count(client: Client, sql: string, values: unknown[] = []): Promise<number> {
  const result = await client.query(sql, values);
  return countRow.parse(result.rows[0]).n;
}

export async function verifyRestoredDatabase(client: Client): Promise<VerifyReport> {
  const checks: VerifyCheck[] = [];
  const counts: Record<string, number> = {};
  for (const table of COUNTED_TABLES) {
    counts[table] = await count(client, `SELECT count(*)::int AS n FROM "${table}"`);
  }

  const migrationRows = await client.query(
    `SELECT migration_name FROM "_prisma_migrations"
     WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`,
  );
  const migrations = z
    .array(z.object({ migration_name: z.string() }))
    .parse(migrationRows.rows)
    .map((row) => row.migration_name);
  checks.push({
    name: "migrations applied",
    ok: migrations.length > 0,
    detail: migrations.join(", ") || "none",
  });

  const indexRows = await client.query(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = 'public' AND indexdef LIKE 'CREATE UNIQUE INDEX%'`,
  );
  const indexes = new Set(
    z
      .array(z.object({ indexname: z.string() }))
      .parse(indexRows.rows)
      .map((row) => row.indexname),
  );
  const missingIndexes = UNIQUE_INDEXES.filter((name) => !indexes.has(name));
  checks.push({
    name: "unique keys present",
    ok: missingIndexes.length === 0,
    detail:
      missingIndexes.length === 0
        ? `${UNIQUE_INDEXES.length} found`
        : `missing ${missingIndexes.join(", ")}`,
  });

  const missingTriggers: string[] = [];
  for (const { table, trigger } of APPEND_ONLY_TRIGGERS) {
    const enabled = await count(
      client,
      `SELECT count(*)::int AS n FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
       WHERE c.relname = $1 AND t.tgname = $2 AND t.tgenabled <> 'D'`,
      [table, trigger],
    );
    if (enabled !== 1) missingTriggers.push(trigger);
  }
  checks.push({
    name: "append-only triggers enabled",
    ok: missingTriggers.length === 0,
    detail:
      missingTriggers.length === 0
        ? APPEND_ONLY_TRIGGERS.map((t) => t.trigger).join(", ")
        : `missing ${missingTriggers.join(", ")}`,
  });

  const keyRows = await client.query(
    `SELECT conname FROM pg_constraint WHERE contype = 'f' AND convalidated`,
  );
  const keys = new Set(
    z
      .array(z.object({ conname: z.string() }))
      .parse(keyRows.rows)
      .map((row) => row.conname),
  );
  const missingKeys = FOREIGN_KEYS.filter((name) => !keys.has(name));
  checks.push({
    name: "foreign keys present",
    ok: missingKeys.length === 0,
    detail:
      missingKeys.length === 0
        ? `${FOREIGN_KEYS.length} found`
        : `missing ${missingKeys.join(", ")}`,
  });

  for (const orphan of ORPHANS) {
    const n = await count(client, orphan.sql);
    checks.push({ name: `no ${orphan.name}`, ok: n === 0, detail: `${n} found` });
  }

  return { ok: checks.every((check) => check.ok), counts, migrations, checks };
}

export interface CommentTrace {
  comment: { id: string; seedCommentId: string; source: string; status: string };
  classifications: {
    id: string;
    wordListId: string;
    wordListVersion: number;
    status: string;
    matchCount: number;
  }[];
  wordLists: { id: string; version: number; status: string; entryCount: number }[];
  decisions: { id: string; decision: string; classificationId: string; appealId: string | null }[];
  appeals: { id: string; status: string }[];
  auditActions: string[];
}

export async function traceComment(
  client: Client,
  commentId: string,
): Promise<CommentTrace | null> {
  const comment = await client.query(
    `SELECT id, "seedCommentId", source::text AS source, status::text AS status FROM "Comment" WHERE id = $1`,
    [commentId],
  );
  if (comment.rowCount === 0) return null;
  const classifications = await client.query(
    `SELECT id, "wordListId", "wordListVersion", status::text AS status, jsonb_array_length(matches)::int AS "matchCount"
     FROM "Classification" WHERE "commentId" = $1 ORDER BY "wordListVersion"`,
    [commentId],
  );
  const wordLists = await client.query(
    `SELECT w.id, w.version, w.status::text AS status, count(e.id)::int AS "entryCount"
     FROM "WordList" w LEFT JOIN "WordEntry" e ON e."wordListId" = w.id
     WHERE w.id IN (SELECT "wordListId" FROM "Classification" WHERE "commentId" = $1)
     GROUP BY w.id ORDER BY w.version`,
    [commentId],
  );
  const decisions = await client.query(
    `SELECT id, decision::text AS decision, "classificationId", "appealId"
     FROM "ModerationDecision" WHERE "commentId" = $1 ORDER BY "createdAt", id`,
    [commentId],
  );
  const appeals = await client.query(
    `SELECT id, status::text AS status FROM "Appeal" WHERE "commentId" = $1 ORDER BY "createdAt", id`,
    [commentId],
  );
  const audit = await client.query(
    `SELECT action FROM "AuditEntry" WHERE resource = $1 ORDER BY "createdAt", id`,
    [`comment:${commentId}`],
  );
  return {
    comment: comment.rows[0] as CommentTrace["comment"],
    classifications: classifications.rows as CommentTrace["classifications"],
    wordLists: wordLists.rows as CommentTrace["wordLists"],
    decisions: decisions.rows as CommentTrace["decisions"],
    appeals: appeals.rows as CommentTrace["appeals"],
    auditActions: z
      .array(z.object({ action: z.string() }))
      .parse(audit.rows)
      .map((row) => row.action),
  };
}

async function main() {
  const { values } = parseArgs({ options: { "trace-comment": { type: "string" } } });
  const url = process.env.RESTORE_DATABASE_URL;
  if (!url) throw new Error("Set RESTORE_DATABASE_URL to the restored database.");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");
    await client.query("BEGIN READ ONLY");
    const report = await verifyRestoredDatabase(client);
    console.log(`database ${client.database ?? "unknown"}`);
    for (const [table, n] of Object.entries(report.counts)) console.log(`count ${table} ${n}`);
    for (const check of report.checks) {
      console.log(`${check.ok ? "PASS" : "FAIL"} ${check.name}: ${check.detail}`);
    }
    const commentId = values["trace-comment"];
    if (commentId) {
      const trace = await traceComment(client, z.uuid().parse(commentId));
      console.log(trace ? `trace ${JSON.stringify(trace)}` : "trace: comment not found");
      if (!trace) report.ok = false;
    }
    await client.query("ROLLBACK");
    console.log(report.ok ? "restore-verify: ok" : "restore-verify: FAILED");
    process.exitCode = report.ok ? 0 : 1;
  } finally {
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "restore-verify failed");
    process.exitCode = 1;
  });
}
