import { beforeEach, describe, expect, it } from "vitest";
import { POST as classifyRoute } from "@/app/api/classify/route";
import { findMatches } from "@/domain/matcher";
import { moderatorActor, workerActor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { ForbiddenError } from "@/server/errors";
import { saveWordList } from "@/server/word-list";
import { createBusiness, createComment, resetDatabase } from "../helpers";
import { apiRequest, createModerator, readJson, signedIn } from "../auth-helpers";

const db = getDb();

beforeEach(resetDatabase);

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `classify-key-${keyCounter.toString().padStart(4, "0")}`;
}

async function setup(words: string[] = ["scam", "spam"]) {
  const business = await createBusiness();
  const actor = moderatorActor("m1", business.id);
  if (words.length > 0) {
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: words.map((value) => ({ value, active: true })),
    });
  }
  return { business, actor };
}

async function statusOf(id: string) {
  return (await db.comment.findUniqueOrThrow({ where: { id } })).status;
}

describe("classifyComments service", () => {
  it("queues a flagged comment with entries, positions and list version (CG-F3-P)", async () => {
    const { business, actor } = await setup();
    const flagged = await createComment(business.id, { text: "SCAM alert" });
    const result = await classifyComments(db, actor, { rerun: false });
    expect(result).toMatchObject({
      wordListVersion: 1,
      processed: 1,
      flagged: 1,
      unflagged: 0,
      skipped: 0,
      failed: 0,
    });

    expect(await statusOf(flagged.id)).toBe("queued");
    const classification = await db.classification.findFirstOrThrow({
      where: { commentId: flagged.id },
    });
    expect(classification).toMatchObject({
      status: "flagged",
      wordListVersion: 1,
      matches: [{ entry: "scam", start: 0, end: 4 }],
    });
  });

  it("leaves an unflagged comment classified with no queue action (CG-F3-P)", async () => {
    const { business, actor } = await setup();
    const clean = await createComment(business.id, { text: "Lovely product" });
    await classifyComments(db, actor, { rerun: false });
    expect(await statusOf(clean.id)).toBe("classified");
    expect(
      await db.classification.findFirstOrThrow({ where: { commentId: clean.id } }),
    ).toMatchObject({
      status: "unflagged",
      matches: [],
    });
  });

  it("creates no second row and no state change when run again for the same version (CG-F3-F)", async () => {
    const { business, actor } = await setup();
    const comment = await createComment(business.id, { text: "spam" });
    await classifyComments(db, actor, { rerun: false });
    const again = await classifyComments(db, actor, { rerun: true });
    expect(again).toMatchObject({ processed: 0, skipped: 1 });
    expect(await db.classification.count({ where: { commentId: comment.id } })).toBe(1);
    expect(await statusOf(comment.id)).toBe("queued");
  });

  it("keeps the first classification after a list edit and re-runs with the new version (CG-X-VR1)", async () => {
    const { business, actor } = await setup(["scam"]);
    const clean = await createComment(business.id, { text: "great spam" });
    const flagged = await createComment(business.id, { text: "a scam" });
    await classifyComments(db, actor, { rerun: false });
    expect(await statusOf(clean.id)).toBe("classified");

    await saveWordList(db, actor, {
      baseVersion: 1,
      idempotencyKey: key(),
      entries: [{ value: "spam", active: true }],
    });
    const notYet = await classifyComments(db, actor, { rerun: false });
    expect(notYet.processed).toBe(0);

    const rerun = await classifyComments(db, actor, { rerun: true });
    expect(rerun).toMatchObject({ wordListVersion: 2, processed: 2, flagged: 1, unflagged: 1 });
    const versions = await db.classification.findMany({
      where: { commentId: clean.id },
      orderBy: { wordListVersion: "asc" },
    });
    expect(versions.map((row) => [row.wordListVersion, row.status])).toEqual([
      [1, "unflagged"],
      [2, "flagged"],
    ]);
    expect(await statusOf(clean.id)).toBe("queued");
    expect(await statusOf(flagged.id)).toBe("queued");

    const repeat = await classifyComments(db, actor, { rerun: true });
    expect(repeat).toMatchObject({ processed: 0, skipped: 2 });
    expect(await db.classification.count()).toBe(4);
  });

  it("keeps a decided comment's status on re-run and records the new classification (CG-04)", async () => {
    const { business, actor } = await setup(["scam"]);
    const decided = await createComment(business.id, {
      text: "a scam",
      status: "hidden_or_allowed",
    });
    await classifyComments(db, actor, { rerun: true });
    expect(await statusOf(decided.id)).toBe("hidden_or_allowed");
    expect(await db.classification.count({ where: { commentId: decided.id } })).toBe(1);
  });

  it("writes nothing and keeps comments received when the list has no active entries (CG-04)", async () => {
    const { business, actor } = await setup([]);
    const comment = await createComment(business.id, { text: "scam" });
    const none = await classifyComments(db, actor, { rerun: false });
    expect(none).toMatchObject({
      wordListVersion: null,
      processed: 0,
      reason: "no_active_entries",
    });

    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: false }],
    });
    expect(await classifyComments(db, actor, { rerun: false })).toMatchObject({
      reason: "no_active_entries",
    });
    expect(await db.classification.count()).toBe(0);
    expect(await statusOf(comment.id)).toBe("received");
  });

  it("returns an empty result when there are no comments", async () => {
    const { actor } = await setup();
    expect(await classifyComments(db, actor, { rerun: false })).toMatchObject({
      processed: 0,
      flagged: 0,
      failed: 0,
    });
  });

  it("isolates a failing comment, leaves it unclassified and lets a retry succeed (CG-F3-F)", async () => {
    const { business, actor } = await setup();
    const broken = await createComment(business.id, { text: "trigger failure scam" });
    const fine = await createComment(business.id, { text: "spam" });
    const failingMatcher: typeof findMatches = (text, entries) => {
      if (text.startsWith("trigger failure")) throw new Error("synthetic matcher failure");
      return findMatches(text, entries);
    };
    const first = await classifyComments(db, actor, { rerun: false }, { matcher: failingMatcher });
    expect(first).toMatchObject({ processed: 1, failed: 1, failedCommentIds: [broken.id] });
    expect(await statusOf(broken.id)).toBe("received");
    expect(await db.classification.count({ where: { commentId: broken.id } })).toBe(0);
    expect(await statusOf(fine.id)).toBe("queued");

    const retry = await classifyComments(db, actor, { rerun: false });
    expect(retry).toMatchObject({ processed: 1, failed: 0 });
    expect(await statusOf(broken.id)).toBe("queued");
  });

  it("classifies only the selected comments when IDs are given", async () => {
    const { business, actor } = await setup();
    const picked = await createComment(business.id, { text: "scam" });
    const other = await createComment(business.id, { text: "spam" });
    await classifyComments(db, actor, { rerun: false, commentIds: [picked.id] });
    expect(await statusOf(picked.id)).toBe("queued");
    expect(await statusOf(other.id)).toBe("received");
  });

  it("ignores selected comment IDs from another business", async () => {
    const { actor } = await setup();
    const otherBusiness = await createBusiness("Brand B");
    const foreign = await createComment(otherBusiness.id, { text: "scam" });
    const result = await classifyComments(db, actor, { rerun: false, commentIds: [foreign.id] });
    expect(result.processed).toBe(0);
    expect(await statusOf(foreign.id)).toBe("received");
  });

  it("records each classification as the worker and the run as the moderator", async () => {
    const { business, actor } = await setup();
    await createComment(business.id, { text: "synthetic scam text" });
    await classifyComments(db, actor, { rerun: false });
    const perComment = await db.auditEntry.findMany({ where: { action: "classification.create" } });
    expect(perComment).toHaveLength(1);
    expect(perComment[0]).toMatchObject({
      actor: "worker",
      outcome: "success",
      detail: { wordListVersion: 1, result: "flagged", matchCount: 1, status: "queued" },
    });
    const run = await db.auditEntry.findMany({ where: { action: "classification.run" } });
    expect(run[0]).toMatchObject({ actor: "moderator:m1", detail: { processed: 1, flagged: 1 } });
    expect(JSON.stringify([...perComment, ...run])).not.toContain("synthetic scam text");
  });

  it("never hides or decides anything, and the worker cannot run or decide (CG-F3-F)", async () => {
    const { business, actor } = await setup();
    await createComment(business.id, { text: "scam" });
    await classifyComments(db, actor, { rerun: false });
    expect(await db.moderationDecision.count()).toBe(0);
    expect(await db.comment.count({ where: { status: "hidden_or_allowed" } })).toBe(0);

    const worker = workerActor(business.id);
    await expect(classifyComments(db, worker, { rerun: false })).rejects.toThrow(ForbiddenError);
    expect(() => authorize(worker, "decision.create", { businessId: business.id })).toThrow(
      ForbiddenError,
    );
  });
});

describe("classify route", () => {
  async function session(name = "Brand A") {
    const business = await createBusiness(name);
    const moderator = await createModerator(
      business.id,
      `${name.replace(/\W/g, "").toLowerCase()}@example.test`,
    );
    const actor = moderatorActor(moderator.id, business.id);
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    return { business, ...(await signedIn(moderator.id)) };
  }

  function classify(token: string | undefined, csrf: string | undefined, body: unknown) {
    return classifyRoute(apiRequest("/api/classify", { method: "POST", token, csrf, body }));
  }

  it("runs classification and returns counts only (CG-F3-P)", async () => {
    const { business, token, csrf } = await session();
    await createComment(business.id, { text: "synthetic scam text" });
    const response = await classify(token, csrf, { rerun: false });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ processed: 1, flagged: 1 });
    expect(text).not.toContain("synthetic scam text");
  });

  it("denies anonymous classification with 401 (CG-F3-F)", async () => {
    expect((await classify(undefined, undefined, { rerun: false })).status).toBe(401);
  });

  it("denies classification for another business with 403 (CG-F3-F)", async () => {
    const { token, csrf } = await session("Brand A");
    const other = await createBusiness("Brand B");
    await createComment(other.id, { text: "scam" });
    const response = await classify(token, csrf, { rerun: false, businessId: other.id });
    expect(response.status).toBe(403);
    expect(await db.classification.count()).toBe(0);
  });

  it("validates the request body", async () => {
    const { token, csrf } = await session();
    for (const body of [
      { rerun: "yes" },
      { rerun: false, commentIds: ["not-a-uuid"] },
      { rerun: false, extra: 1 },
    ]) {
      const response = await classify(token, csrf, body);
      expect(response.status).toBe(422);
      expect((await readJson(response)).error).toBeDefined();
    }
  });
});
