import { randomUUID } from "node:crypto";
import { getDb } from "@/server/db";

const TABLES = [
  "AuditEntry",
  "IdempotencyKey",
  "ModerationDecision",
  "Appeal",
  "Classification",
  "WordEntry",
  "WordList",
  "Comment",
  "Session",
  "Moderator",
  "Business",
];

export async function resetDatabase(): Promise<void> {
  const db = getDb();
  const existing = await db.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  const names = new Set(existing.map((row) => row.tablename));
  const toTruncate = TABLES.filter((table) => names.has(table)).map((table) => `"${table}"`);
  if (toTruncate.length > 0) {
    await db.$executeRawUnsafe(`TRUNCATE ${toTruncate.join(", ")} CASCADE`);
  }
}

export async function createBusiness(name = "Synthetic Brand") {
  return getDb().business.create({ data: { name } });
}

export async function createComment(
  businessId: string,
  overrides: Partial<{
    seedCommentId: string;
    text: string;
    authorLabel: string;
    status: "received" | "classified" | "queued" | "hidden_or_allowed" | "appealed";
  }> = {},
) {
  return getDb().comment.create({
    data: {
      businessId,
      seedCommentId: overrides.seedCommentId ?? `seed-${randomUUID().slice(0, 8)}`,
      source: "synthetic",
      authorLabel: overrides.authorLabel ?? "Synthetic User",
      text: overrides.text ?? "A synthetic comment",
      postedAt: new Date("2026-11-01T10:00:00Z"),
      status: overrides.status ?? "received",
    },
  });
}

export async function createWordList(businessId: string, values: string[], version = 1) {
  return getDb().wordList.create({
    data: {
      businessId,
      version,
      status: "active",
      createdBy: "moderator:test",
      entries: { create: values.map((value) => ({ businessId, value })) },
    },
    include: { entries: true },
  });
}
