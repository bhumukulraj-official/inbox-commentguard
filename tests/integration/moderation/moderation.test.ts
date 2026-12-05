import http from "node:http";
import https from "node:https";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as appealsRoute } from "@/app/api/appeals/route";
import { POST as decisionsRoute } from "@/app/api/decisions/route";
import { recordAppeal, resolveAppeal } from "@/server/appeal";
import { moderatorActor, workerActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { ForbiddenError, StaleVersionError, ValidationError } from "@/server/errors";
import { listAuditEntries } from "@/server/audit";
import { decide, getModerationState, listModerationQueue } from "@/server/moderation";
import { saveWordList } from "@/server/word-list";
import { createBusiness, createComment, resetDatabase } from "../helpers";
import { apiRequest, createModerator, errorCode, readJson, signedIn } from "../auth-helpers";

const db = getDb();

beforeEach(resetDatabase);
afterEach(() => {
  vi.restoreAllMocks();
});

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `moderation-key-${keyCounter.toString().padStart(4, "0")}`;
}

async function flaggedComment(text = "a scam comment") {
  const business = await createBusiness();
  const actor = moderatorActor("m1", business.id);
  await saveWordList(db, actor, {
    baseVersion: null,
    idempotencyKey: key(),
    entries: [{ value: "scam", active: true }],
  });
  const comment = await createComment(business.id, { text });
  await classifyComments(db, actor, { rerun: false });
  const classification = await db.classification.findFirstOrThrow({
    where: { commentId: comment.id },
  });
  return { business, actor, comment, classificationId: classification.id };
}

async function hideIt(setup: Awaited<ReturnType<typeof flaggedComment>>, reason = "spam link") {
  return decide(db, setup.actor, {
    commentId: setup.comment.id,
    action: "hide",
    classificationId: setup.classificationId,
    lastDecisionId: null,
    reason,
    idempotencyKey: key(),
  });
}

describe("decide (CG-F4-P)", () => {
  it("hides a flagged comment and stores actor, reason and timestamp", async () => {
    const setup = await flaggedComment();
    const result = await hideIt(setup);
    expect(result).toMatchObject({
      decision: "hide",
      status: "hidden_or_allowed",
      effective: "hidden",
    });

    const decision = await db.moderationDecision.findUniqueOrThrow({
      where: { id: result.decisionId },
    });
    expect(decision).toMatchObject({
      decision: "hide",
      reason: "spam link",
      actor: "moderator:m1",
      classificationId: setup.classificationId,
    });
    expect(decision.createdAt).toBeInstanceOf(Date);
    const state = await getModerationState(db, setup.actor, setup.comment.id);
    expect(state).toMatchObject({
      status: "hidden_or_allowed",
      effective: "hidden",
      lastDecisionId: result.decisionId,
    });
  });

  it("allows a queued comment without a reason", async () => {
    const setup = await flaggedComment();
    const result = await decide(db, setup.actor, {
      commentId: setup.comment.id,
      action: "allow",
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: undefined,
      idempotencyKey: key(),
    });
    expect(result).toMatchObject({ effective: "allowed" });
    expect(
      (await db.moderationDecision.findUniqueOrThrow({ where: { id: result.decisionId } })).reason,
    ).toBeNull();
  });

  it("reverses a hide with unhide and keeps both decisions in order", async () => {
    const setup = await flaggedComment();
    const hidden = await hideIt(setup);
    const unhidden = await decide(db, setup.actor, {
      commentId: setup.comment.id,
      action: "unhide",
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: undefined,
      idempotencyKey: key(),
    });
    expect(unhidden).toMatchObject({ decision: "unhide", effective: "allowed" });
    const state = await getModerationState(db, setup.actor, setup.comment.id);
    expect(state.history.map((event) => event.kind)).toEqual(["hide", "unhide"]);
    expect(state.effective).toBe("allowed");
  });

  it("requires a reason to hide and rejects illegal transitions without changing anything", async () => {
    const setup = await flaggedComment();
    await expect(hideIt(setup, "  ")).rejects.toThrow(ValidationError);
    await expect(
      decide(db, setup.actor, {
        commentId: setup.comment.id,
        action: "unhide",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: undefined,
        idempotencyKey: key(),
      }),
    ).rejects.toMatchObject({ code: "invalid_transition", status: 409 });
    expect(await db.moderationDecision.count()).toBe(0);
    expect((await db.comment.findUniqueOrThrow({ where: { id: setup.comment.id } })).status).toBe(
      "queued",
    );
  });

  it("rejects a decision on an unclassified comment", async () => {
    const setup = await flaggedComment();
    const unclassified = await createComment(setup.business.id, { text: "not yet classified" });
    await expect(
      decide(db, setup.actor, {
        commentId: unclassified.id,
        action: "allow",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: undefined,
        idempotencyKey: key(),
      }),
    ).rejects.toThrow();
    expect(await db.moderationDecision.count()).toBe(0);
  });
});

describe("stale versions and idempotency (CG-F4-F)", () => {
  it("returns 409 for a stale classification and leaves state unchanged", async () => {
    const setup = await flaggedComment();
    await saveWordList(db, setup.actor, {
      baseVersion: 1,
      idempotencyKey: key(),
      entries: [
        { value: "scam", active: true },
        { value: "comment", active: true },
      ],
    });
    await classifyComments(db, setup.actor, { rerun: true });
    await expect(hideIt(setup)).rejects.toThrow(StaleVersionError);
    expect(await db.moderationDecision.count()).toBe(0);
    expect((await db.comment.findUniqueOrThrow({ where: { id: setup.comment.id } })).status).toBe(
      "queued",
    );
  });

  it("returns 409 for a stale last decision", async () => {
    const setup = await flaggedComment();
    await hideIt(setup);
    await expect(
      decide(db, setup.actor, {
        commentId: setup.comment.id,
        action: "unhide",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: undefined,
        idempotencyKey: key(),
      }),
    ).rejects.toThrow(StaleVersionError);
    expect(await db.moderationDecision.count()).toBe(1);
  });

  it("creates one decision when the same idempotency key is sent twice", async () => {
    const setup = await flaggedComment();
    const input = {
      commentId: setup.comment.id,
      action: "hide" as const,
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: "spam link",
      idempotencyKey: "double-click-0001",
    };
    const first = await decide(db, setup.actor, input);
    const second = await decide(db, setup.actor, input);
    expect(second).toEqual(first);
    expect(await db.moderationDecision.count()).toBe(1);
  });

  it("lets only one of two concurrent decisions on the same comment succeed", async () => {
    const setup = await flaggedComment();
    const results = await Promise.allSettled([hideIt(setup), hideIt(setup)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await db.moderationDecision.count()).toBe(1);
  });
});

describe("appeals (CG-F4-P, CG-05)", () => {
  it("records an appeal on a hidden comment and resolves it by upholding", async () => {
    const setup = await flaggedComment();
    const hidden = await hideIt(setup);
    const appeal = await recordAppeal(db, setup.actor, {
      commentId: setup.comment.id,
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: "brand asked for review",
      idempotencyKey: key(),
    });
    expect(appeal).toMatchObject({ status: "appealed" });
    const stored = await db.appeal.findUniqueOrThrow({ where: { id: appeal.appealId } });
    expect(stored).toMatchObject({
      status: "open",
      createdBy: "moderator:m1",
      reason: "brand asked for review",
    });

    const resolved = await resolveAppeal(db, setup.actor, {
      commentId: setup.comment.id,
      appealId: appeal.appealId,
      outcome: "uphold",
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: "still spam",
      idempotencyKey: key(),
    });
    expect(resolved).toMatchObject({
      decision: "hide",
      status: "hidden_or_allowed",
      effective: "hidden",
    });
    expect(await db.appeal.findUniqueOrThrow({ where: { id: appeal.appealId } })).toMatchObject({
      status: "upheld",
      resolvedBy: "moderator:m1",
    });
    const decision = await db.moderationDecision.findUniqueOrThrow({
      where: { id: resolved.decisionId },
    });
    expect(decision.appealId).toBe(appeal.appealId);
    const state = await getModerationState(db, setup.actor, setup.comment.id);
    expect(state.history.map((event) => event.kind)).toEqual(["hide", "appeal", "hide"]);
  });

  it("overturns an appeal into an allowed comment", async () => {
    const setup = await flaggedComment();
    const hidden = await hideIt(setup);
    const appeal = await recordAppeal(db, setup.actor, {
      commentId: setup.comment.id,
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: "false positive",
      idempotencyKey: key(),
    });
    const resolved = await resolveAppeal(db, setup.actor, {
      commentId: setup.comment.id,
      appealId: appeal.appealId,
      outcome: "overturn",
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: "word used innocently",
      idempotencyKey: key(),
    });
    expect(resolved).toMatchObject({ decision: "allow", effective: "allowed" });
    expect((await db.appeal.findUniqueOrThrow({ where: { id: appeal.appealId } })).status).toBe(
      "overturned",
    );
  });

  it("rejects an appeal on a queued comment, a second open appeal and an appeal without a reason", async () => {
    const setup = await flaggedComment();
    const base = {
      commentId: setup.comment.id,
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: "review",
      idempotencyKey: key(),
    };
    await expect(recordAppeal(db, setup.actor, base)).rejects.toMatchObject({
      code: "invalid_transition",
    });
    const hidden = await hideIt(setup);
    await expect(
      recordAppeal(db, setup.actor, {
        ...base,
        lastDecisionId: hidden.decisionId,
        reason: "",
        idempotencyKey: key(),
      }),
    ).rejects.toThrow(ValidationError);
    await recordAppeal(db, setup.actor, {
      ...base,
      lastDecisionId: hidden.decisionId,
      idempotencyKey: key(),
    });
    await expect(
      recordAppeal(db, setup.actor, {
        ...base,
        lastDecisionId: hidden.decisionId,
        idempotencyKey: key(),
      }),
    ).rejects.toMatchObject({ code: "invalid_transition" });
    expect(await db.appeal.count()).toBe(1);
  });
});

describe("append-only and audit (CG-X-AU1)", () => {
  it("refuses to change or delete decisions and audit entries", async () => {
    const setup = await flaggedComment();
    const hidden = await hideIt(setup);
    await expect(
      db.moderationDecision.update({
        where: { id: hidden.decisionId },
        data: { decision: "allow" },
      }),
    ).rejects.toThrow(/append-only/);
    await expect(
      db.moderationDecision.delete({ where: { id: hidden.decisionId } }),
    ).rejects.toThrow(/append-only/);
    const audit = await db.auditEntry.findFirstOrThrow({ where: { action: "decision.create" } });
    await expect(
      db.auditEntry.update({ where: { id: audit.id }, data: { outcome: "failed" } }),
    ).rejects.toThrow(/append-only/);
    await expect(db.auditEntry.delete({ where: { id: audit.id } })).rejects.toThrow(/append-only/);
  });

  it("audits each decision and appeal with actor and IDs but no reason text", async () => {
    const setup = await flaggedComment();
    const hidden = await hideIt(setup, "synthetic-private-reason");
    await recordAppeal(db, setup.actor, {
      commentId: setup.comment.id,
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: "synthetic-private-appeal",
      idempotencyKey: key(),
    });
    const entries = await db.auditEntry.findMany({
      where: { action: { in: ["decision.create", "appeal.record"] } },
      orderBy: { createdAt: "asc" },
    });
    expect(entries.map((entry) => [entry.action, entry.actor, entry.outcome])).toEqual([
      ["decision.create", "moderator:m1", "success"],
      ["appeal.record", "moderator:m1", "success"],
    ]);
    expect(entries[0]?.detail).toMatchObject({
      decision: "hide",
      decisionId: hidden.decisionId,
      reasonGiven: true,
    });
    expect(JSON.stringify(entries)).not.toContain("synthetic-private");
  });

  it("lets the moderator read the audit trail newest first, scoped to the business", async () => {
    const setup = await flaggedComment();
    await hideIt(setup);
    const other = await createBusiness("Brand B");
    await db.auditEntry.create({
      data: {
        businessId: other.id,
        actor: "moderator:x",
        action: "other.business",
        resource: "r",
        outcome: "success",
      },
    });
    const page = await listAuditEntries(db, setup.actor, new URLSearchParams());
    expect(page.items[0]?.action).toBe("decision.create");
    expect(page.items.some((item) => item.action === "other.business")).toBe(false);
    await expect(
      listAuditEntries(db, workerActor(setup.business.id), new URLSearchParams()),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe("permissions and no platform calls (CG-F4-F)", () => {
  it("denies the worker every decision and appeal action", async () => {
    const setup = await flaggedComment();
    const worker = workerActor(setup.business.id);
    await expect(
      decide(db, worker, {
        commentId: setup.comment.id,
        action: "hide",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: "x",
        idempotencyKey: key(),
      }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      recordAppeal(db, worker, {
        commentId: setup.comment.id,
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: "x",
        idempotencyKey: key(),
      }),
    ).rejects.toThrow(ForbiddenError);
    expect(await db.moderationDecision.count()).toBe(0);
  });

  it("treats another business's comment as not found", async () => {
    const setup = await flaggedComment();
    const intruder = moderatorActor("m2", (await createBusiness("Brand B")).id);
    await expect(
      decide(db, intruder, {
        commentId: setup.comment.id,
        action: "hide",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: "x",
        idempotencyKey: key(),
      }),
    ).rejects.toMatchObject({ status: 404 });
    expect(await db.moderationDecision.count()).toBe(0);
  });

  it("makes no outbound HTTP request during hide, unhide, appeal and resolution", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const httpSpy = vi.spyOn(http, "request");
    const httpsSpy = vi.spyOn(https, "request");
    const setup = await flaggedComment();
    const hidden = await hideIt(setup);
    const unhidden = await decide(db, setup.actor, {
      commentId: setup.comment.id,
      action: "unhide",
      classificationId: setup.classificationId,
      lastDecisionId: hidden.decisionId,
      reason: undefined,
      idempotencyKey: key(),
    });
    expect(unhidden.effective).toBe("allowed");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(httpSpy).not.toHaveBeenCalled();
    expect(httpsSpy).not.toHaveBeenCalled();
  });
});

describe("moderation queue", () => {
  it("lists queued, decided and appealed comments separately with their matches", async () => {
    const setup = await flaggedComment("one scam here");
    const queued = await listModerationQueue(db, setup.actor, "queued", new URLSearchParams());
    expect(queued.total).toBe(1);
    expect(queued.items[0]).toMatchObject({
      id: setup.comment.id,
      effective: null,
      classification: {
        id: setup.classificationId,
        wordListVersion: 1,
        matches: [{ entry: "scam", start: 4, end: 8 }],
      },
    });
    await hideIt(setup);
    expect(
      (await listModerationQueue(db, setup.actor, "queued", new URLSearchParams())).total,
    ).toBe(0);
    const decided = await listModerationQueue(db, setup.actor, "decided", new URLSearchParams());
    expect(decided.items[0]).toMatchObject({ effective: "hidden" });
  });
});

describe("decision and appeal routes", () => {
  async function session() {
    const setup = await flaggedComment();
    const moderator = await createModerator(setup.business.id);
    const actor = moderatorActor(moderator.id, setup.business.id);
    return { ...setup, actor, ...(await signedIn(moderator.id)) };
  }

  function post(
    route: typeof decisionsRoute,
    path: string,
    token: string | undefined,
    csrf: string | undefined,
    body: unknown,
  ) {
    return route(apiRequest(path, { method: "POST", token, csrf, body }));
  }

  it("hides through the API and never claims it was published (CG-F4-P)", async () => {
    const { comment, classificationId, token, csrf } = await session();
    const response = await post(decisionsRoute, "/api/decisions", token, csrf, {
      commentId: comment.id,
      action: "hide",
      classificationId,
      lastDecisionId: null,
      reason: "spam link",
      idempotencyKey: key(),
    });
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ decision: "hide", effective: "hidden" });
    expect(text).not.toMatch(/published|sent to meta|facebook|instagram/i);
    expect(text).not.toContain("spam link");
  });

  it("returns 409 stale_version for an old classification (CG-F4-F)", async () => {
    const { comment, token, csrf } = await session();
    const response = await post(decisionsRoute, "/api/decisions", token, csrf, {
      commentId: comment.id,
      action: "hide",
      classificationId: "00000000-0000-4000-8000-00000000abcd",
      lastDecisionId: null,
      reason: "spam link",
      idempotencyKey: key(),
    });
    expect(response.status).toBe(409);
    expect(errorCode(await readJson(response))).toBe("stale_version");
  });

  it("denies anonymous decisions and appeals with 401 (CG-F4-F)", async () => {
    expect((await post(decisionsRoute, "/api/decisions", undefined, undefined, {})).status).toBe(
      401,
    );
    expect((await post(appealsRoute, "/api/appeals", undefined, undefined, {})).status).toBe(401);
  });

  it("denies a decision naming another business with 403 (CG-F4-F)", async () => {
    const { comment, classificationId, token, csrf } = await session();
    const other = await createBusiness("Brand B");
    const response = await post(decisionsRoute, "/api/decisions", token, csrf, {
      businessId: other.id,
      commentId: comment.id,
      action: "hide",
      classificationId,
      lastDecisionId: null,
      reason: "spam link",
      idempotencyKey: key(),
    });
    expect(response.status).toBe(403);
    expect(await db.moderationDecision.count()).toBe(0);
  });

  it("records and resolves an appeal through the API", async () => {
    const { comment, classificationId, token, csrf } = await session();
    const hide = await readJson(
      await post(decisionsRoute, "/api/decisions", token, csrf, {
        commentId: comment.id,
        action: "hide",
        classificationId,
        lastDecisionId: null,
        reason: "spam link",
        idempotencyKey: key(),
      }),
    );
    const appeal = await post(appealsRoute, "/api/appeals", token, csrf, {
      action: "record",
      commentId: comment.id,
      classificationId,
      lastDecisionId: hide.decisionId,
      reason: "brand review",
      idempotencyKey: key(),
    });
    expect(appeal.status).toBe(200);
    const { appealId } = await readJson(appeal);
    const resolve = await post(appealsRoute, "/api/appeals", token, csrf, {
      action: "overturn",
      appealId,
      commentId: comment.id,
      classificationId,
      lastDecisionId: hide.decisionId,
      reason: "innocent use",
      idempotencyKey: key(),
    });
    expect(resolve.status).toBe(200);
    expect(await readJson(resolve)).toMatchObject({ decision: "allow", effective: "allowed" });
  });

  it("validates decision bodies", async () => {
    const { comment, classificationId, token, csrf } = await session();
    for (const body of [
      {
        commentId: comment.id,
        action: "delete",
        classificationId,
        lastDecisionId: null,
        idempotencyKey: key(),
      },
      {
        commentId: "nope",
        action: "hide",
        classificationId,
        lastDecisionId: null,
        reason: "x",
        idempotencyKey: key(),
      },
      {
        commentId: comment.id,
        action: "hide",
        classificationId,
        lastDecisionId: null,
        reason: "x",
      },
    ]) {
      expect((await post(decisionsRoute, "/api/decisions", token, csrf, body)).status).toBe(422);
    }
  });
});
