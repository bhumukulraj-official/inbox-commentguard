import { z } from "zod";
import {
  type CommentStatus,
  type DecisionKind,
  type ModerationAction,
  type ModerationState,
  type PreviewState,
  applyAction,
  validateReason,
} from "@/domain/comment-state";
import type { Prisma } from "@/generated/prisma/client";
import { recordAudit } from "@/server/audit";
import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { parseStoredMatches } from "@/server/classify";
import { now } from "@/server/clock";
import type { Db, Tx } from "@/server/db";
import { getEnv } from "@/server/env";
import {
  InvalidTransitionError,
  NotFoundError,
  StaleVersionError,
  ValidationError,
} from "@/server/errors";
import { runIdempotent } from "@/server/idempotency";
import { parsePage } from "@/server/pagination";

export const STALE_DECISION_MESSAGE =
  "This comment changed since you loaded it. Refresh and review it again.";

export interface VersionedInput {
  commentId: string;
  classificationId: string;
  lastDecisionId: string | null;
  reason?: unknown;
  idempotencyKey: string;
}

export interface DecideInput extends VersionedInput {
  action: DecisionKind;
}

export interface DecisionResult {
  decisionId: string;
  commentId: string;
  decision: DecisionKind;
  status: CommentStatus;
  effective: PreviewState;
}

export interface ModerationContext {
  state: ModerationState;
  latestClassificationId: string | null;
  lastDecisionId: string | null;
  openAppealId: string | null;
  // Every new event is stamped after the latest one so history order never ties.
  nextEventAt: Date;
}

export function effectiveFrom(decision: DecisionKind | undefined): PreviewState | null {
  if (!decision) return null;
  return decision === "hide" ? "hidden" : "allowed";
}

export function requireReason(action: ModerationAction, raw: unknown): string | null {
  const result = validateReason(action, raw, getEnv().MODERATION_REASON_REQUIRED);
  if (!result.ok) throw new ValidationError([{ field: "reason", message: result.message }]);
  return result.reason;
}

// Locks the comment row so decisions and appeals on one comment are serialised.
export async function loadModerationContext(
  tx: Tx,
  businessId: string,
  commentId: string,
): Promise<ModerationContext> {
  if (!z.uuid().safeParse(commentId).success) throw new NotFoundError("Comment not found.");
  const locked = await tx.$queryRaw<Array<{ status: CommentStatus }>>`
    SELECT status FROM "Comment"
    WHERE id = ${commentId}::uuid AND "businessId" = ${businessId}::uuid
    FOR UPDATE`;
  const comment = locked[0];
  if (!comment) throw new NotFoundError("Comment not found.");

  const [classification, decision, openAppeal, lastAppeal] = await Promise.all([
    tx.classification.findFirst({
      where: { commentId },
      orderBy: { wordListVersion: "desc" },
      select: { id: true, status: true },
    }),
    tx.moderationDecision.findFirst({
      where: { commentId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, decision: true, createdAt: true },
    }),
    tx.appeal.findFirst({ where: { commentId, status: "open" }, select: { id: true } }),
    tx.appeal.findFirst({
      where: { commentId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  const latestEvent = Math.max(
    decision?.createdAt.getTime() ?? 0,
    lastAppeal?.createdAt.getTime() ?? 0,
  );
  return {
    state: {
      status: comment.status,
      effective: effectiveFrom(decision?.decision),
      latestClassification: classification?.status ?? null,
      openAppeal: openAppeal !== null,
    },
    latestClassificationId: classification?.id ?? null,
    lastDecisionId: decision?.id ?? null,
    openAppealId: openAppeal?.id ?? null,
    nextEventAt: new Date(Math.max(now().getTime(), latestEvent + 1)),
  };
}

// CG-F4-F: the moderator acted on what they saw; anything newer is a 409 and changes nothing.
export function checkAction(
  context: ModerationContext,
  input: Pick<VersionedInput, "classificationId" | "lastDecisionId">,
  action: ModerationAction,
) {
  if (context.latestClassificationId !== null) {
    if (context.latestClassificationId !== input.classificationId) {
      throw new StaleVersionError(STALE_DECISION_MESSAGE);
    }
    if (context.lastDecisionId !== input.lastDecisionId) {
      throw new StaleVersionError(STALE_DECISION_MESSAGE);
    }
  }
  const result = applyAction(context.state, action);
  if (!result.ok) throw new InvalidTransitionError(result.message);
  return result;
}

export async function decide(db: Db, actor: Actor, input: DecideInput): Promise<DecisionResult> {
  authorize(actor, "decision.create", { businessId: actor.businessId });
  const reason = requireReason(input.action, input.reason);
  const businessId = actor.businessId;
  const { result } = await runIdempotent(
    db,
    { businessId, actor: actor.label, route: "decision.create" },
    input.idempotencyKey,
    {
      commentId: input.commentId,
      action: input.action,
      classificationId: input.classificationId,
      lastDecisionId: input.lastDecisionId,
      reason,
    },
    async (tx) => {
      const context = await loadModerationContext(tx, businessId, input.commentId);
      const next = checkAction(context, input, input.action);
      const decision = await tx.moderationDecision.create({
        data: {
          businessId,
          commentId: input.commentId,
          classificationId: input.classificationId,
          decision: input.action,
          reason,
          actor: actor.label,
          createdAt: context.nextEventAt,
        },
        select: { id: true },
      });
      await tx.comment.update({ where: { id: input.commentId }, data: { status: next.status } });
      await recordAudit(tx, {
        businessId,
        actor: actor.label,
        action: "decision.create",
        resource: `comment:${input.commentId}`,
        outcome: "success",
        detail: {
          decision: input.action,
          decisionId: decision.id,
          classificationId: input.classificationId,
          previousStatus: context.state.status,
          status: next.status,
          reasonGiven: reason !== null,
        },
        createdAt: context.nextEventAt,
      });
      const outcome: DecisionResult = {
        decisionId: decision.id,
        commentId: input.commentId,
        decision: input.action,
        status: next.status,
        effective: next.effective,
      };
      return { ...outcome };
    },
  );
  return result;
}

export type HistoryKind = DecisionKind | "appeal";

export interface HistoryEvent {
  id: string;
  kind: HistoryKind;
  at: Date;
  actor: string;
  reason: string | null;
}

interface ModerationRows {
  status: CommentStatus;
  classifications: Array<{
    id: string;
    wordListVersion: number;
    status: "flagged" | "unflagged";
    matches: unknown;
  }>;
  decisions: Array<{
    id: string;
    decision: DecisionKind;
    reason: string | null;
    actor: string;
    createdAt: Date;
  }>;
  appeals: Array<{
    id: string;
    status: "open" | "upheld" | "overturned";
    reason: string | null;
    createdBy: string;
    createdAt: Date;
  }>;
}

const MODERATION_SELECT = {
  status: true,
  classifications: {
    select: { id: true, wordListVersion: true, status: true, matches: true },
    orderBy: { wordListVersion: "desc" },
    take: 1,
  },
  decisions: {
    select: { id: true, decision: true, reason: true, actor: true, createdAt: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
  appeals: {
    select: { id: true, status: true, reason: true, createdBy: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.CommentSelect;

function summarise(rows: ModerationRows) {
  const latest = rows.classifications[0];
  const lastDecision = rows.decisions.at(-1);
  const history: HistoryEvent[] = [
    ...rows.decisions.map((decision) => ({
      id: decision.id,
      kind: decision.decision,
      at: decision.createdAt,
      actor: decision.actor,
      reason: decision.reason,
    })),
    ...rows.appeals.map((appeal) => ({
      id: appeal.id,
      kind: "appeal" as const,
      at: appeal.createdAt,
      actor: appeal.createdBy,
      reason: appeal.reason,
    })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  return {
    status: rows.status,
    effective: effectiveFrom(lastDecision?.decision),
    classification: latest
      ? {
          id: latest.id,
          wordListVersion: latest.wordListVersion,
          status: latest.status,
          matches: parseStoredMatches(latest.matches),
        }
      : null,
    lastDecisionId: lastDecision?.id ?? null,
    openAppealId: rows.appeals.find((appeal) => appeal.status === "open")?.id ?? null,
    history,
  };
}

export async function getModerationState(db: Db, actor: Actor, commentId: string) {
  authorize(actor, "decision.read", { businessId: actor.businessId });
  const rows = await db.comment.findFirst({
    where: { id: commentId, businessId: actor.businessId },
    select: MODERATION_SELECT,
  });
  if (!rows) throw new NotFoundError("Comment not found.");
  const summary = summarise(rows);
  return { ...summary, latestClassificationId: summary.classification?.id ?? null };
}

export const QUEUE_VIEWS = {
  queued: ["queued"],
  decided: ["hidden_or_allowed"],
  appealed: ["appealed"],
} as const satisfies Record<string, readonly CommentStatus[]>;

export type QueueView = keyof typeof QUEUE_VIEWS;

export async function listModerationQueue(
  db: Db,
  actor: Actor,
  view: QueueView,
  params: URLSearchParams,
) {
  authorize(actor, "decision.read", { businessId: actor.businessId });
  const { page, pageSize, skip, take } = parsePage(params, 20);
  const where = { businessId: actor.businessId, status: { in: [...QUEUE_VIEWS[view]] } };
  const [rows, total] = await Promise.all([
    db.comment.findMany({
      where,
      select: {
        id: true,
        seedCommentId: true,
        authorLabel: true,
        text: true,
        postedAt: true,
        source: true,
        ...MODERATION_SELECT,
      },
      orderBy: [{ postedAt: "desc" }, { id: "desc" }],
      skip,
      take,
    }),
    db.comment.count({ where }),
  ]);
  const items = rows.map(({ id, seedCommentId, authorLabel, text, postedAt, source, ...rest }) => ({
    id,
    seedCommentId,
    authorLabel,
    text,
    postedAt,
    source,
    ...summarise(rest),
  }));
  return { items, total, page, pageSize };
}
