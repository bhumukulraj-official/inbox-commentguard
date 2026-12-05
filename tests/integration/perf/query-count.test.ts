import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { recordAppeal } from "@/server/appeal";
import { listAuditEntries } from "@/server/audit";
import { type Actor, moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { decide, getModerationState, listModerationQueue } from "@/server/moderation";
import { listComments } from "@/server/comments";
import { createBusiness, createComment, createWordList, resetDatabase } from "../helpers";

// §S6 / §S12: page reads must issue a fixed number of statements, not one per comment.
const counting = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" }),
  log: [{ emit: "event", level: "query" }],
});
let statements = 0;
counting.$on("query", () => {
  statements += 1;
});

afterAll(async () => {
  await counting.$disconnect();
});
beforeEach(resetDatabase);

async function addFlaggedComments(actor: Actor, count: number, offset: number) {
  for (let index = 0; index < count; index += 1) {
    await createComment(actor.businessId, {
      seedCommentId: `perf-${offset + index}`,
      text: `synthetic scam comment ${offset + index}`,
    });
  }
  await classifyComments(getDb(), actor, { rerun: false });
  const queued = await getDb().comment.findMany({
    where: { businessId: actor.businessId, status: "queued" },
    select: { id: true },
  });
  for (const [index, comment] of queued.entries()) {
    if (index % 2 === 1) continue;
    const state = await getModerationState(getDb(), actor, comment.id);
    const hidden = await decide(getDb(), actor, {
      commentId: comment.id,
      action: "hide",
      classificationId: state.latestClassificationId ?? "",
      lastDecisionId: state.lastDecisionId,
      reason: "synthetic reason",
      idempotencyKey: randomUUID(),
    });
    if (index % 4 === 0) {
      await recordAppeal(getDb(), actor, {
        commentId: comment.id,
        classificationId: state.latestClassificationId ?? "",
        lastDecisionId: hidden.decisionId,
        reason: "synthetic appeal",
        idempotencyKey: randomUUID(),
      });
    }
  }
}

async function statementsPerRead(actor: Actor): Promise<Record<string, number>> {
  const anyComment = await getDb().comment.findFirstOrThrow({
    where: { businessId: actor.businessId, decisions: { some: {} } },
    select: { id: true },
  });
  const reads: Record<string, () => Promise<unknown>> = {
    comments: () => listComments(counting, actor, new URLSearchParams()),
    "queue queued": () => listModerationQueue(counting, actor, "queued", new URLSearchParams()),
    "queue decided": () => listModerationQueue(counting, actor, "decided", new URLSearchParams()),
    "queue appealed": () => listModerationQueue(counting, actor, "appealed", new URLSearchParams()),
    history: () => getModerationState(counting, actor, anyComment.id),
    audit: () => listAuditEntries(counting, actor, new URLSearchParams()),
  };
  const counts: Record<string, number> = {};
  for (const [name, read] of Object.entries(reads)) {
    statements = 0;
    await read();
    counts[name] = statements;
  }
  return counts;
}

describe("statements per page read (no N+1, §S6)", () => {
  it("comments, queue, history and audit reads issue the same statements for 4 and 44 comments", async () => {
    const business = await createBusiness();
    const actor = moderatorActor(randomUUID(), business.id);
    await createWordList(business.id, ["scam"]);

    await addFlaggedComments(actor, 4, 0);
    const small = await statementsPerRead(actor);
    await addFlaggedComments(actor, 40, 4);
    const large = await statementsPerRead(actor);

    expect(await getDb().comment.count({ where: { businessId: business.id } })).toBe(44);
    expect(large).toEqual(small);
    for (const [name, count] of Object.entries(large)) {
      expect(count, name).toBeLessThanOrEqual(6);
    }
  });
});
