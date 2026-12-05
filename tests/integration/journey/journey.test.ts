import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recordAppeal, resolveAppeal } from "@/server/appeal";
import { listAuditEntries } from "@/server/audit";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { StaleVersionError } from "@/server/errors";
import { decide, getModerationState } from "@/server/moderation";
import { importSeed, importSeedFromFile } from "@/server/seed-import";
import { saveWordList } from "@/server/word-list";
import { createBusiness, resetDatabase } from "../helpers";

const db = getDb();

interface FixtureComment {
  seedCommentId: string;
  text: string;
}
const fixture = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8")) as {
  source: string;
  comments: FixtureComment[];
};
const containing = (word: string) =>
  fixture.comments.filter((comment) => comment.text.toLowerCase().includes(word)).length;

beforeEach(resetDatabase);
afterEach(() => {
  vi.restoreAllMocks();
});

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `journey-key-${keyCounter.toString().padStart(4, "0")}`;
}

async function auditActions(businessId: string) {
  const rows = await db.auditEntry.findMany({
    where: { businessId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => row.action);
}

async function latestClassificationId(commentId: string) {
  const row = await db.classification.findFirstOrThrow({
    where: { commentId },
    orderBy: { wordListVersion: "desc" },
  });
  return row.id;
}

describe("full moderation journey through the services (CG-F1-P … CG-F4-P, CG-X-AU1)", () => {
  it("imports, saves a list, classifies, decides, unhides, appeals and resolves with rows and audit at each step", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const httpSpy = vi.spyOn(http, "request");
    const httpsSpy = vi.spyOn(https, "request");
    const business = await createBusiness();
    const actor = moderatorActor("journey", business.id);

    // 1. Import the approved synthetic fixture.
    const imported = await importSeedFromFile(db, actor);
    expect(imported).toMatchObject({ created: fixture.comments.length, existing: 0 });
    expect(await db.comment.count({ where: { businessId: business.id, status: "received" } })).toBe(
      fixture.comments.length,
    );
    expect(await auditActions(business.id)).toEqual(["seed.import"]);

    // 2. Save the first word list.
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    expect(
      await db.wordList.findFirstOrThrow({ where: { businessId: business.id } }),
    ).toMatchObject({ version: 1, status: "active" });
    expect((await auditActions(business.id)).at(-1)).toBe("wordlist.save");

    // 3. Classify: flagged comments are queued, the rest stay classified.
    const flaggedCount = containing("scam");
    expect(flaggedCount).toBeGreaterThanOrEqual(2);
    const run = await classifyComments(db, actor, { rerun: false });
    expect(run).toMatchObject({
      processed: fixture.comments.length,
      flagged: flaggedCount,
      unflagged: fixture.comments.length - flaggedCount,
    });
    expect(await db.comment.count({ where: { businessId: business.id, status: "queued" } })).toBe(
      flaggedCount,
    );
    expect(
      await db.comment.count({ where: { businessId: business.id, status: "classified" } }),
    ).toBe(fixture.comments.length - flaggedCount);
    const actionsAfterRun = await auditActions(business.id);
    expect(actionsAfterRun.filter((action) => action === "classification.create")).toHaveLength(
      fixture.comments.length,
    );
    expect(actionsAfterRun.at(-1)).toBe("classification.run");

    const [first, second] = await db.comment.findMany({
      where: { businessId: business.id, status: "queued" },
      orderBy: { seedCommentId: "asc" },
    });
    if (!first || !second) throw new Error("expected two queued comments");

    // 4. Hide the first, then unhide it.
    const firstClassification = await latestClassificationId(first.id);
    const hidden = await decide(db, actor, {
      commentId: first.id,
      action: "hide",
      classificationId: firstClassification,
      lastDecisionId: null,
      reason: "synthetic hide reason",
      idempotencyKey: key(),
    });
    expect(hidden).toMatchObject({ status: "hidden_or_allowed", effective: "hidden" });
    const unhidden = await decide(db, actor, {
      commentId: first.id,
      action: "unhide",
      classificationId: firstClassification,
      lastDecisionId: hidden.decisionId,
      reason: undefined,
      idempotencyKey: key(),
    });
    expect(unhidden).toMatchObject({ status: "hidden_or_allowed", effective: "allowed" });
    expect(
      (await db.moderationDecision.findMany({ where: { commentId: first.id } })).map(
        (row) => row.decision,
      ),
    ).toEqual(["hide", "unhide"]);

    // 5. Hide the second, appeal it, then resolve by overturning.
    const secondClassification = await latestClassificationId(second.id);
    const hiddenSecond = await decide(db, actor, {
      commentId: second.id,
      action: "hide",
      classificationId: secondClassification,
      lastDecisionId: null,
      reason: "synthetic hide reason",
      idempotencyKey: key(),
    });
    const appeal = await recordAppeal(db, actor, {
      commentId: second.id,
      classificationId: secondClassification,
      lastDecisionId: hiddenSecond.decisionId,
      reason: "synthetic appeal reason",
      idempotencyKey: key(),
    });
    expect(appeal).toMatchObject({ status: "appealed", effective: "hidden" });
    expect((await db.comment.findUniqueOrThrow({ where: { id: second.id } })).status).toBe(
      "appealed",
    );
    const resolved = await resolveAppeal(db, actor, {
      commentId: second.id,
      appealId: appeal.appealId,
      outcome: "overturn",
      classificationId: secondClassification,
      lastDecisionId: hiddenSecond.decisionId,
      reason: "synthetic resolution reason",
      idempotencyKey: key(),
    });
    expect(resolved).toMatchObject({ decision: "allow", effective: "allowed" });
    expect(await db.appeal.findUniqueOrThrow({ where: { id: appeal.appealId } })).toMatchObject({
      status: "overturned",
      resolvedBy: actor.label,
    });
    expect(await getModerationState(db, actor, second.id)).toMatchObject({
      status: "hidden_or_allowed",
      effective: "allowed",
      openAppealId: null,
    });

    // Every decision and audit row is attributable and timestamped (CG-X-AU1).
    const decisions = await db.moderationDecision.findMany({ where: { businessId: business.id } });
    expect(decisions).toHaveLength(4);
    for (const row of decisions) {
      expect(row.actor).toBe(actor.label);
      expect(row.createdAt).toBeInstanceOf(Date);
    }
    const audit = await db.auditEntry.findMany({ where: { businessId: business.id } });
    for (const row of audit) {
      expect(row.actor.length).toBeGreaterThan(0);
      expect(row.createdAt).toBeInstanceOf(Date);
    }
    expect((await auditActions(business.id)).slice(-5)).toEqual([
      "decision.create",
      "decision.create",
      "decision.create",
      "appeal.record",
      "appeal.resolve",
    ]);
    const auditText = JSON.stringify(audit);
    for (const comment of fixture.comments) expect(auditText).not.toContain(comment.text);
    expect(auditText).not.toContain("synthetic hide reason");

    // No provider exists: the whole journey made no outbound request.
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(httpSpy).not.toHaveBeenCalled();
    expect(httpsSpy).not.toHaveBeenCalled();
  });
});

describe("list edit and explicit re-run (CG-X-VR1, CG-F4-F)", () => {
  it("keeps both classification versions and rejects a decision made on the old one with 409", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("vr1", business.id);
    await importSeedFromFile(db, actor);
    const saved = await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    await classifyComments(db, actor, { rerun: false });
    const queued = await db.comment.findFirstOrThrow({
      where: { businessId: business.id, status: "queued" },
    });
    const oldClassification = await latestClassificationId(queued.id);

    await saveWordList(db, actor, {
      baseVersion: saved.version,
      idempotencyKey: key(),
      entries: [
        { value: "scam", active: true },
        { value: "spam", active: true },
      ],
    });
    await classifyComments(db, actor, { rerun: true });
    const versions = await db.classification.findMany({
      where: { commentId: queued.id },
      orderBy: { wordListVersion: "asc" },
    });
    expect(versions.map((row) => row.wordListVersion)).toEqual([1, 2]);

    const decisionsBefore = await db.moderationDecision.count();
    await expect(
      decide(db, actor, {
        commentId: queued.id,
        action: "hide",
        classificationId: oldClassification,
        lastDecisionId: null,
        reason: "based on the old list",
        idempotencyKey: key(),
      }),
    ).rejects.toBeInstanceOf(StaleVersionError);
    expect(await db.moderationDecision.count()).toBe(decisionsBefore);
    expect((await db.comment.findUniqueOrThrow({ where: { id: queued.id } })).status).toBe(
      "queued",
    );

    const rerunAgain = await classifyComments(db, actor, { rerun: true });
    expect(rerunAgain.processed).toBe(0);
    expect(await db.classification.count({ where: { commentId: queued.id } })).toBe(2);
  });
});

describe("transaction rollback when the audit write fails (§S6)", () => {
  async function failAuditInserts() {
    await db.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION cg_test_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'injected audit failure'; END; $$`);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER cg_test_fail_audit BEFORE INSERT ON "AuditEntry"
      FOR EACH ROW EXECUTE FUNCTION cg_test_fail_audit()`);
  }
  async function restoreAudit() {
    await db.$executeRawUnsafe(`DROP TRIGGER IF EXISTS cg_test_fail_audit ON "AuditEntry"`);
    await db.$executeRawUnsafe(`DROP FUNCTION IF EXISTS cg_test_fail_audit()`);
  }

  afterEach(restoreAudit);

  it("leaves no partial decision, status change or idempotency record", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("rollback", business.id);
    await importSeedFromFile(db, actor);
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    await classifyComments(db, actor, { rerun: false });
    const queued = await db.comment.findFirstOrThrow({
      where: { businessId: business.id, status: "queued" },
    });
    const classificationId = await latestClassificationId(queued.id);

    await failAuditInserts();
    const idempotencyKey = key();
    await expect(
      decide(db, actor, {
        commentId: queued.id,
        action: "hide",
        classificationId,
        lastDecisionId: null,
        reason: "synthetic reason",
        idempotencyKey,
      }),
    ).rejects.toThrow();
    await restoreAudit();

    expect(await db.moderationDecision.count({ where: { commentId: queued.id } })).toBe(0);
    expect((await db.comment.findUniqueOrThrow({ where: { id: queued.id } })).status).toBe(
      "queued",
    );
    expect(await db.idempotencyKey.count({ where: { key: idempotencyKey } })).toBe(0);
  });

  it("leaves no word-list version and no comments when their audit write fails", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("rollback", business.id);
    await failAuditInserts();
    await expect(
      saveWordList(db, actor, {
        baseVersion: null,
        idempotencyKey: key(),
        entries: [{ value: "scam", active: true }],
      }),
    ).rejects.toThrow();
    await expect(importSeed(db, actor, fixture)).rejects.toThrow();
    await restoreAudit();

    expect(await db.wordList.count({ where: { businessId: business.id } })).toBe(0);
    expect(await db.wordEntry.count({ where: { businessId: business.id } })).toBe(0);
    expect(await db.comment.count({ where: { businessId: business.id } })).toBe(0);
  });
});

describe("seed import with new and duplicate IDs (CG-F1-P)", () => {
  it("creates only the new comments and keeps the existing ones unchanged", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("mixed", business.id);
    const firstFive = { ...fixture, comments: fixture.comments.slice(0, 5) };
    await importSeed(db, actor, firstFive);
    const before = await db.comment.findMany({
      where: { businessId: business.id },
      orderBy: { seedCommentId: "asc" },
    });

    const result = await importSeed(db, actor, fixture);
    expect(result).toMatchObject({ created: fixture.comments.length - 5, existing: 5 });
    expect(await db.comment.count({ where: { businessId: business.id } })).toBe(
      fixture.comments.length,
    );
    const after = await db.comment.findMany({
      where: { businessId: business.id, seedCommentId: { in: before.map((c) => c.seedCommentId) } },
      orderBy: { seedCommentId: "asc" },
    });
    expect(after).toEqual(before);
  });
});

describe("pagination caps (§S6)", () => {
  it("never returns more than 100 audit entries per page", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("pages", business.id);
    await db.auditEntry.createMany({
      data: Array.from({ length: 105 }, (_, index) => ({
        businessId: business.id,
        actor: "moderator:pages",
        action: "test.entry",
        resource: `entry:${index}`,
        outcome: "success" as const,
      })),
    });
    const page = await listAuditEntries(db, actor, new URLSearchParams("pageSize=100000"));
    expect(page.pageSize).toBe(100);
    expect(page.items).toHaveLength(100);
    expect(page.total).toBe(105);
    const last = await listAuditEntries(db, actor, new URLSearchParams("pageSize=100000&page=2"));
    expect(last.items).toHaveLength(5);
  });
});
