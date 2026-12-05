import { recordAppeal } from "@/server/appeal";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { decide } from "@/server/moderation";
import { importSeedFromFile } from "@/server/seed-import";
import { saveWordList } from "@/server/word-list";
import { createBusiness } from "../helpers";
import { createModerator, signedIn } from "../auth-helpers";

let keyCounter = 0;
export function key(prefix = "sec") {
  keyCounter += 1;
  return `${prefix}-key-${keyCounter.toString().padStart(5, "0")}`;
}

// One business with every kind of row: comments, list and entries, classifications, a hide
// decision, an open appeal and audit entries.
export async function populatedBusiness(name: string) {
  const db = getDb();
  const business = await createBusiness(name);
  const moderator = await createModerator(
    business.id,
    `${name.replace(/\W/g, "").toLowerCase()}@example.test`,
  );
  const actor = moderatorActor(moderator.id, business.id);
  await importSeedFromFile(db, actor);
  const list = await saveWordList(db, actor, {
    baseVersion: null,
    idempotencyKey: key(name),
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
  const hidden = await decide(db, actor, {
    commentId: comment.id,
    action: "hide",
    classificationId: classification.id,
    lastDecisionId: null,
    reason: `${name} synthetic hide reason`,
    idempotencyKey: key(name),
  });
  const appeal = await recordAppeal(db, actor, {
    commentId: comment.id,
    classificationId: classification.id,
    lastDecisionId: hidden.decisionId,
    reason: `${name} synthetic appeal reason`,
    idempotencyKey: key(name),
  });
  const session = await signedIn(moderator.id);
  return {
    business,
    moderator,
    actor,
    list,
    comment,
    classification,
    decisionId: hidden.decisionId,
    appealId: appeal.appealId,
    ...session,
  };
}
