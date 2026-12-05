import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { recordAppeal } from "@/server/appeal";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { StaleVersionError } from "@/server/errors";
import { decide } from "@/server/moderation";
import { importSeed } from "@/server/seed-import";
import { saveWordList } from "@/server/word-list";
import { createBusiness, resetDatabase } from "../helpers";
import { holdLock, settle, waitForLockWaiters } from "./barrier";

const db = getDb();
const fixture: unknown = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8"));
const FIXTURE_SIZE = (fixture as { comments: unknown[] }).comments.length;

beforeEach(resetDatabase);

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `race-key-${keyCounter.toString().padStart(5, "0")}`;
}

async function queuedComment() {
  const business = await createBusiness();
  const actor = moderatorActor("racer", business.id);
  await importSeed(db, actor, fixture);
  const list = await saveWordList(db, actor, {
    baseVersion: null,
    idempotencyKey: key(),
    entries: [{ value: "scam", active: true }],
  });
  await classifyComments(db, actor, { rerun: false });
  const comment = await db.comment.findFirstOrThrow({
    where: { businessId: business.id, status: "queued" },
    orderBy: { seedCommentId: "asc" },
  });
  const classification = await db.classification.findFirstOrThrow({
    where: { commentId: comment.id },
  });
  return { business, actor, list, comment, classificationId: classification.id };
}

function lockComment(commentId: string) {
  return holdLock(`SELECT id FROM "Comment" WHERE id = $1 FOR UPDATE`, [commentId]);
}

describe("racing classification runs (CG-F3-F)", () => {
  it("two simultaneous runs for the same list version leave one classification per comment", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("racer", business.id);
    await importSeed(db, actor, fixture);
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    const barrier = await holdLock(`SELECT id FROM "Comment" WHERE "businessId" = $1 FOR UPDATE`, [
      business.id,
    ]);
    const runs = [
      classifyComments(db, actor, { rerun: false }),
      classifyComments(db, actor, { rerun: false }),
    ];
    await waitForLockWaiters(2);
    await barrier.release();
    const { fulfilled, rejected } = await settle(runs);

    expect(rejected).toEqual([]);
    const perComment = await db.classification.groupBy({
      by: ["commentId", "wordListVersion"],
      where: { businessId: business.id },
      _count: { _all: true },
    });
    expect(perComment).toHaveLength(FIXTURE_SIZE);
    expect(perComment.every((row) => row._count._all === 1)).toBe(true);
    const processed = fulfilled.reduce((sum, run) => sum + run.processed, 0);
    expect(processed).toBe(FIXTURE_SIZE);
    expect(
      await db.auditEntry.count({
        where: { businessId: business.id, action: "classification.create" },
      }),
    ).toBe(FIXTURE_SIZE);
  });
});

describe("racing decisions (CG-F4-F)", () => {
  it("two simultaneous decisions on one queued comment: one succeeds, the other gets 409", async () => {
    const setup = await queuedComment();
    const barrier = await lockComment(setup.comment.id);
    const base = {
      commentId: setup.comment.id,
      classificationId: setup.classificationId,
      lastDecisionId: null,
    };
    const racing = [
      decide(db, setup.actor, { ...base, action: "hide", reason: "first", idempotencyKey: key() }),
      decide(db, setup.actor, { ...base, action: "allow", idempotencyKey: key() }),
    ];
    await waitForLockWaiters(2);
    await barrier.release();
    const { fulfilled, rejected } = await settle(racing);

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toBeInstanceOf(StaleVersionError);
    expect((rejected[0] as StaleVersionError).status).toBe(409);
    const rows = await db.moderationDecision.findMany({ where: { commentId: setup.comment.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(fulfilled[0]?.decisionId);
    expect(
      await db.auditEntry.count({
        where: { action: "decision.create", resource: { contains: setup.comment.id } },
      }),
    ).toBeLessThanOrEqual(1);
  });
});

describe("idempotency replay (§S6)", () => {
  it("a replayed decision key, sequential then parallel, creates one decision", async () => {
    const setup = await queuedComment();
    const input = {
      commentId: setup.comment.id,
      action: "hide" as const,
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: "replayed",
      idempotencyKey: key(),
    };
    const first = await decide(db, setup.actor, input);
    const again = await decide(db, setup.actor, input);
    expect(again).toEqual(first);

    const parallelKey = key();
    const other = await db.comment.findFirstOrThrow({
      where: { businessId: setup.business.id, status: "queued" },
    });
    const otherClassification = await db.classification.findFirstOrThrow({
      where: { commentId: other.id },
    });
    const parallelInput = {
      commentId: other.id,
      action: "hide" as const,
      classificationId: otherClassification.id,
      lastDecisionId: null,
      reason: "parallel replay",
      idempotencyKey: parallelKey,
    };
    const barrier = await lockComment(other.id);
    const racing = [decide(db, setup.actor, parallelInput), decide(db, setup.actor, parallelInput)];
    await waitForLockWaiters(2);
    await barrier.release();
    const { fulfilled, rejected } = await settle(racing);

    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    for (const error of rejected) expect(error).toBeInstanceOf(StaleVersionError);
    expect(await db.moderationDecision.count({ where: { commentId: setup.comment.id } })).toBe(1);
    expect(await db.moderationDecision.count({ where: { commentId: other.id } })).toBe(1);
    expect(await db.idempotencyKey.count({ where: { key: parallelKey } })).toBe(1);
  });

  it("a replayed appeal key, sequential then parallel, creates one appeal", async () => {
    const setup = await queuedComment();
    const hidden = await decide(db, setup.actor, {
      commentId: setup.comment.id,
      action: "hide",
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: "hide first",
      idempotencyKey: key(),
    });
    const input = {
      commentId: setup.comment.id,
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: "appeal once",
      idempotencyKey: key(),
    };
    const first = await recordAppeal(db, setup.actor, input);
    expect(await recordAppeal(db, setup.actor, input)).toEqual(first);
    expect(await db.appeal.count({ where: { commentId: setup.comment.id } })).toBe(1);

    const other = await db.comment.findFirstOrThrow({
      where: { businessId: setup.business.id, status: "queued" },
    });
    const otherClassification = await db.classification.findFirstOrThrow({
      where: { commentId: other.id },
    });
    const otherHidden = await decide(db, setup.actor, {
      commentId: other.id,
      action: "hide",
      classificationId: otherClassification.id,
      lastDecisionId: null,
      reason: "hide other",
      idempotencyKey: key(),
    });
    const parallelInput = {
      commentId: other.id,
      classificationId: otherClassification.id,
      lastDecisionId: otherHidden.decisionId,
      reason: "parallel appeal",
      idempotencyKey: key(),
    };
    const barrier = await lockComment(other.id);
    const racing = [
      recordAppeal(db, setup.actor, parallelInput),
      recordAppeal(db, setup.actor, parallelInput),
    ];
    await waitForLockWaiters(2);
    await barrier.release();
    const { fulfilled } = await settle(racing);
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    expect(await db.appeal.count({ where: { commentId: other.id } })).toBe(1);
  });

  it("a replayed word-list save key, sequential then parallel, creates one version", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("racer", business.id);
    const input = {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    };
    const first = await saveWordList(db, actor, input);
    expect(await saveWordList(db, actor, input)).toEqual(first);
    expect(await db.wordList.count({ where: { businessId: business.id } })).toBe(1);

    const parallelInput = {
      baseVersion: first.version,
      idempotencyKey: key(),
      entries: [{ value: "spam", active: true }],
    };
    const barrier = await holdLock(`SELECT id FROM "WordList" WHERE id = $1 FOR UPDATE`, [
      first.id,
    ]);
    const racing = [saveWordList(db, actor, parallelInput), saveWordList(db, actor, parallelInput)];
    await waitForLockWaiters(2);
    await barrier.release();
    const { fulfilled, rejected } = await settle(racing);
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);
    for (const error of rejected) expect(error).toBeInstanceOf(StaleVersionError);
    expect(await db.wordList.count({ where: { businessId: business.id } })).toBe(2);
  });
});

describe("racing word-list saves (CG-04, §S6)", () => {
  it("two saves from the same base version: one wins, the other gets 409, and the list equals the winner", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("racer", business.id);
    const base = await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    const barrier = await holdLock(`SELECT id FROM "WordList" WHERE id = $1 FOR UPDATE`, [base.id]);
    const racing = [
      saveWordList(db, actor, {
        baseVersion: base.version,
        idempotencyKey: key(),
        entries: [{ value: "from tab one", active: true }],
      }),
      saveWordList(db, actor, {
        baseVersion: base.version,
        idempotencyKey: key(),
        entries: [{ value: "from tab two", active: true }],
      }),
    ];
    await waitForLockWaiters(2);
    await barrier.release();
    const { fulfilled, rejected } = await settle(racing);

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toBeInstanceOf(StaleVersionError);
    const active = await db.wordList.findFirstOrThrow({
      where: { businessId: business.id, status: "active" },
      include: { entries: true },
    });
    expect(active.id).toBe(fulfilled[0]?.id);
    expect(active.version).toBe(2);
    expect(await db.wordList.count({ where: { businessId: business.id } })).toBe(2);
    const first = await db.wordList.findFirstOrThrow({
      where: { id: base.id },
      include: { entries: true },
    });
    expect(first.status).toBe("superseded");
    expect(first.entries.map((entry) => entry.value)).toEqual(["scam"]);
  });
});

describe("racing seed imports (CG-F1-P)", () => {
  it("two simultaneous imports of overlapping IDs create each comment once and report it once", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("racer", business.id);
    const barrier = await holdLock(
      `INSERT INTO "Comment" (id, "businessId", "seedCommentId", source, "authorLabel", text, "postedAt", status, "updatedAt")
       VALUES (gen_random_uuid(), $1, 'c-001', 'synthetic', 'Barrier', 'barrier row', now(), 'received', now())`,
      [business.id],
    );
    const racing = [importSeed(db, actor, fixture), importSeed(db, actor, fixture)];
    await waitForLockWaiters(2);
    await barrier.release("ROLLBACK");
    const { fulfilled, rejected } = await settle(racing);

    expect(rejected).toEqual([]);
    expect(await db.comment.count({ where: { businessId: business.id } })).toBe(FIXTURE_SIZE);
    const [one, two] = fulfilled;
    expect(one?.comments.map((c) => c.id).sort()).toEqual(two?.comments.map((c) => c.id).sort());
    expect((one?.created ?? 0) + (two?.created ?? 0)).toBe(FIXTURE_SIZE);
  });
});
