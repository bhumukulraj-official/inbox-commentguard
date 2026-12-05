import type { DecisionKind, PreviewState } from "@/domain/comment-state";
import { recordAudit } from "@/server/audit";
import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import type { Db } from "@/server/db";
import { StaleVersionError } from "@/server/errors";
import { runIdempotent } from "@/server/idempotency";
import {
  STALE_DECISION_MESSAGE,
  type VersionedInput,
  checkAction,
  loadModerationContext,
  requireReason,
} from "@/server/moderation";

export interface AppealResult {
  appealId: string;
  commentId: string;
  status: "appealed";
  effective: PreviewState;
}

export interface ResolveAppealInput extends VersionedInput {
  appealId: string;
  outcome: "uphold" | "overturn";
}

export interface ResolveAppealResult {
  appealId: string;
  decisionId: string;
  commentId: string;
  decision: DecisionKind;
  status: "hidden_or_allowed";
  effective: PreviewState;
}

// CG-05: the moderator records an appeal on a hidden comment on the brand's behalf.
export async function recordAppeal(
  db: Db,
  actor: Actor,
  input: VersionedInput,
): Promise<AppealResult> {
  authorize(actor, "appeal.record", { businessId: actor.businessId });
  const reason = requireReason("appeal", input.reason);
  const businessId = actor.businessId;

  const { result } = await runIdempotent(
    db,
    { businessId, actor: actor.label, route: "appeal.record" },
    input.idempotencyKey,
    {
      commentId: input.commentId,
      classificationId: input.classificationId,
      lastDecisionId: input.lastDecisionId,
      reason,
    },
    async (tx) => {
      const context = await loadModerationContext(tx, businessId, input.commentId);
      const next = checkAction(context, input, "appeal");
      const appeal = await tx.appeal.create({
        data: {
          businessId,
          commentId: input.commentId,
          status: "open",
          reason,
          createdBy: actor.label,
          createdAt: context.nextEventAt,
        },
        select: { id: true },
      });
      await tx.comment.update({ where: { id: input.commentId }, data: { status: next.status } });
      await recordAudit(tx, {
        businessId,
        actor: actor.label,
        action: "appeal.record",
        resource: `comment:${input.commentId}`,
        outcome: "success",
        detail: { appealId: appeal.id, reasonGiven: reason !== null },
        createdAt: context.nextEventAt,
      });
      const outcome: AppealResult = {
        appealId: appeal.id,
        commentId: input.commentId,
        status: "appealed",
        effective: next.effective,
      };
      return { ...outcome };
    },
  );
  return result;
}

// CG-05: an appeal is resolved by a hide (uphold) or allow (overturn) decision.
export async function resolveAppeal(
  db: Db,
  actor: Actor,
  input: ResolveAppealInput,
): Promise<ResolveAppealResult> {
  authorize(actor, "appeal.resolve", { businessId: actor.businessId });
  const reason = requireReason(input.outcome, input.reason);
  const businessId = actor.businessId;

  const { result } = await runIdempotent(
    db,
    { businessId, actor: actor.label, route: "appeal.resolve" },
    input.idempotencyKey,
    {
      commentId: input.commentId,
      appealId: input.appealId,
      outcome: input.outcome,
      classificationId: input.classificationId,
      lastDecisionId: input.lastDecisionId,
      reason,
    },
    async (tx) => {
      const context = await loadModerationContext(tx, businessId, input.commentId);
      if (context.openAppealId !== null && context.openAppealId !== input.appealId) {
        throw new StaleVersionError(STALE_DECISION_MESSAGE);
      }
      const next = checkAction(context, input, input.outcome);
      const decisionKind: DecisionKind = input.outcome === "uphold" ? "hide" : "allow";
      const decision = await tx.moderationDecision.create({
        data: {
          businessId,
          commentId: input.commentId,
          classificationId: input.classificationId,
          appealId: input.appealId,
          decision: decisionKind,
          reason,
          actor: actor.label,
          createdAt: context.nextEventAt,
        },
        select: { id: true },
      });
      await tx.appeal.update({
        where: { id: input.appealId },
        data: {
          status: input.outcome === "uphold" ? "upheld" : "overturned",
          resolvedBy: actor.label,
          resolvedAt: context.nextEventAt,
        },
      });
      await tx.comment.update({ where: { id: input.commentId }, data: { status: next.status } });
      await recordAudit(tx, {
        businessId,
        actor: actor.label,
        action: "appeal.resolve",
        resource: `comment:${input.commentId}`,
        outcome: "success",
        detail: {
          appealId: input.appealId,
          outcome: input.outcome,
          decisionId: decision.id,
          reasonGiven: reason !== null,
        },
        createdAt: context.nextEventAt,
      });
      const outcome: ResolveAppealResult = {
        appealId: input.appealId,
        decisionId: decision.id,
        commentId: input.commentId,
        decision: decisionKind,
        status: "hidden_or_allowed",
        effective: next.effective,
      };
      return { ...outcome };
    },
  );
  return result;
}
