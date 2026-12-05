import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { traceComment, verifyRestoredDatabase } from "../../../scripts/restore-verify";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { decide } from "@/server/moderation";
import { importSeedFromFile } from "@/server/seed-import";
import { saveWordList } from "@/server/word-list";
import { createBusiness, resetDatabase } from "../helpers";

const db = getDb();
let client: Client;

beforeEach(async () => {
  await resetDatabase();
  client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
});

afterEach(async () => {
  await client.query("ROLLBACK");
  await client.end();
});

async function seedModeratedComment() {
  const business = await createBusiness();
  const actor = moderatorActor("restore", business.id);
  await importSeedFromFile(db, actor);
  await saveWordList(db, actor, {
    baseVersion: null,
    idempotencyKey: "restore-key-0001",
    entries: [{ value: "scam", active: true }],
  });
  await classifyComments(db, actor, { rerun: false });
  const queued = await db.comment.findFirstOrThrow({
    where: { businessId: business.id, status: "queued" },
    orderBy: { seedCommentId: "asc" },
  });
  const classification = await db.classification.findFirstOrThrow({
    where: { commentId: queued.id },
  });
  const decision = await decide(db, actor, {
    commentId: queued.id,
    action: "hide",
    classificationId: classification.id,
    lastDecisionId: null,
    reason: "synthetic restore reason",
    idempotencyKey: "restore-key-0002",
  });
  return { business, queued, classification, decision };
}

describe("restore verification (CG-X-OP1)", () => {
  it("passes on a consistent database and reports counts without comment text", async () => {
    const { queued } = await seedModeratedComment();
    await client.query("BEGIN READ ONLY");

    const report = await verifyRestoredDatabase(client);

    expect(report.ok).toBe(true);
    expect(report.checks.every((check) => check.ok)).toBe(true);
    expect(report.migrations).toEqual(["20261205000000_init", "20261205000100_moderator_session"]);
    expect(report.counts).toMatchObject({
      Business: 1,
      Comment: 12,
      WordList: 1,
      Classification: 12,
      ModerationDecision: 1,
    });
    expect(JSON.stringify(report)).not.toContain(queued.text);
  });

  it("traces one comment to its classification, list, decision and audit by ID", async () => {
    const { queued, classification, decision } = await seedModeratedComment();
    await client.query("BEGIN READ ONLY");

    const trace = await traceComment(client, queued.id);

    expect(trace).toMatchObject({
      comment: { id: queued.id, seedCommentId: queued.seedCommentId, status: "hidden_or_allowed" },
      classifications: [{ id: classification.id, wordListVersion: 1, status: "flagged" }],
      wordLists: [{ version: 1, status: "active", entryCount: 1 }],
      decisions: [
        { id: decision.decisionId, decision: "hide", classificationId: classification.id },
      ],
      auditActions: ["classification.create", "decision.create"],
    });
    expect(JSON.stringify(trace)).not.toContain(queued.text);
    expect(JSON.stringify(trace)).not.toContain(queued.authorLabel);
    expect(await traceComment(client, randomUUID())).toBeNull();
  });

  it("fails when a decision references a missing classification", async () => {
    const { business, queued } = await seedModeratedComment();
    await client.query("BEGIN");
    await client.query(
      `ALTER TABLE "ModerationDecision" DROP CONSTRAINT "ModerationDecision_classificationId_fkey"`,
    );
    await client.query(
      `INSERT INTO "ModerationDecision" (id, "businessId", "commentId", "classificationId", decision, actor)
       VALUES ($1, $2, $3, $4, 'allow', 'moderator:restore')`,
      [randomUUID(), business.id, queued.id, randomUUID()],
    );

    const report = await verifyRestoredDatabase(client);

    expect(report.ok).toBe(false);
    expect(report.checks).toContainEqual({
      name: "no decisions referencing a missing classification",
      ok: false,
      detail: "1 found",
    });
    expect(report.checks).toContainEqual({
      name: "foreign keys present",
      ok: false,
      detail: "missing ModerationDecision_classificationId_fkey",
    });
  });

  it("fails when an append-only trigger is missing", async () => {
    await seedModeratedComment();
    await client.query("BEGIN");
    await client.query(`DROP TRIGGER "AuditEntry_append_only" ON "AuditEntry"`);

    const report = await verifyRestoredDatabase(client);

    expect(report.ok).toBe(false);
    expect(report.checks).toContainEqual({
      name: "append-only triggers enabled",
      ok: false,
      detail: "missing AuditEntry_append_only",
    });
  });
});
