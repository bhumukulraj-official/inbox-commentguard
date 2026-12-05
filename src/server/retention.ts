import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { recordAudit } from "@/server/audit";
import { now as clockNow } from "@/server/clock";
import type { Db, Tx } from "@/server/db";

// CG-06 (approved assumption, flagged for counsel): erasure anonymises comment text, author label,
// stored match entries and free-text reasons. IDs, statuses, decision values, counts and timestamps
// stay, because decisions and audit entries are append-only (ADR-002). Nothing is deleted.

export const ERASED = "[erased]";
export const SCRIPT_ACTOR = "owner-script";

const DAY_MS = 24 * 60 * 60 * 1000;

export class RetentionInputError extends Error {}

// Database and validation errors can echo input values, so only this module's own messages print.
export function scriptErrorMessage(error: unknown): string {
  if (error instanceof RetentionInputError) return error.message;
  if (error instanceof z.ZodError) return "invalid arguments";
  return "unexpected error";
}

const businessIdSchema = z.uuid();
const daysSchema = z.number().int().positive().max(36_500);
const authorSchema = z.string().trim().min(1).max(100);

export interface RetentionScope {
  businessId: string;
  days: number;
  now?: Date;
}

export interface AnonymiseCounts {
  applied: boolean;
  comments: number;
  classifications: number;
  decisionsRedacted: number;
  appealsRedacted: number;
}

function cutoffFor(days: number, at: Date): Date {
  return new Date(at.getTime() - daysSchema.parse(days) * DAY_MS);
}

async function requireBusiness(client: Db | Tx, businessId: string): Promise<string> {
  const id = businessIdSchema.parse(businessId);
  const business = await client.business.findUnique({ where: { id }, select: { id: true } });
  if (!business) throw new RetentionInputError("unknown business");
  return id;
}

const notAnonymised: Prisma.CommentWhereInput = {
  NOT: { text: ERASED, authorLabel: ERASED },
};

export async function retentionReport(db: Db, scope: RetentionScope) {
  const businessId = await requireBusiness(db, scope.businessId);
  const cutoff = cutoffFor(scope.days, scope.now ?? clockNow());
  const old = { createdAt: { lt: cutoff } };
  const [
    commentTotal,
    commentOld,
    commentAnonymised,
    decisionTotal,
    decisionOld,
    appealTotal,
    appealOld,
    auditTotal,
    auditOld,
  ] = await Promise.all([
    db.comment.count({ where: { businessId } }),
    db.comment.count({ where: { businessId, ...old, ...notAnonymised } }),
    db.comment.count({ where: { businessId, text: ERASED, authorLabel: ERASED } }),
    db.moderationDecision.count({ where: { businessId, reason: { not: null } } }),
    db.moderationDecision.count({ where: { businessId, reason: { not: null }, comment: old } }),
    db.appeal.count({ where: { businessId, reason: { not: null } } }),
    db.appeal.count({ where: { businessId, reason: { not: null }, comment: old } }),
    db.auditEntry.count({ where: { businessId } }),
    db.auditEntry.count({ where: { businessId, ...old } }),
  ]);
  return {
    businessId,
    days: scope.days,
    cutoff: cutoff.toISOString(),
    comments: { total: commentTotal, olderThanCutoff: commentOld, anonymised: commentAnonymised },
    decisionsWithReason: { total: decisionTotal, olderThanCutoff: decisionOld },
    appealsWithReason: { total: appealTotal, olderThanCutoff: appealOld },
    // Audit rows are append-only and hold no comment text; they are reported, never altered here.
    auditEntries: { total: auditTotal, olderThanCutoff: auditOld },
  };
}

export interface PeriodScope {
  businessId: string;
  from: Date;
  to: Date;
}

// Breach readiness: how many rows of each kind of personal data were created in [from, to).
export async function countPersonalData(db: Db, scope: PeriodScope) {
  const businessId = await requireBusiness(db, scope.businessId);
  if (!(scope.from < scope.to)) {
    throw new RetentionInputError("--from and --to must be ISO dates with --from first");
  }
  const createdAt = { gte: scope.from, lt: scope.to };
  const [
    comments,
    classifications,
    decisionsWithReason,
    appealsWithReason,
    auditEntries,
    moderators,
    sessions,
  ] = await Promise.all([
    db.comment.count({ where: { businessId, createdAt } }),
    db.classification.count({ where: { businessId, createdAt } }),
    db.moderationDecision.count({ where: { businessId, createdAt, reason: { not: null } } }),
    db.appeal.count({ where: { businessId, createdAt, reason: { not: null } } }),
    db.auditEntry.count({ where: { businessId, createdAt } }),
    db.moderator.count({ where: { businessId, createdAt } }),
    db.session.count({ where: { moderator: { businessId }, createdAt } }),
  ]);
  return {
    businessId,
    from: scope.from.toISOString(),
    to: scope.to.toISOString(),
    comments,
    classifications,
    decisionsWithReason,
    appealsWithReason,
    auditEntries,
    moderators,
    sessions,
  };
}

async function countRelated(tx: Tx, businessId: string, commentIds: string[]) {
  const commentId = { in: commentIds };
  const [classifications, decisions, appeals] = await Promise.all([
    tx.classification.count({ where: { businessId, commentId } }),
    tx.moderationDecision.count({
      where: { businessId, commentId, reason: { not: null }, redactedAt: null },
    }),
    tx.appeal.count({ where: { businessId, commentId, reason: { not: null } } }),
  ]);
  return { classifications, decisions, appeals };
}

async function anonymise(
  tx: Tx,
  businessId: string,
  commentIds: string[],
  at: Date,
): Promise<Omit<AnonymiseCounts, "applied" | "comments">> {
  if (commentIds.length === 0) {
    return { classifications: 0, decisionsRedacted: 0, appealsRedacted: 0 };
  }
  await tx.comment.updateMany({
    where: { businessId, id: { in: commentIds } },
    data: { text: ERASED, authorLabel: ERASED },
  });
  const classifications = await tx.$executeRaw`
    UPDATE "Classification"
    SET "matches" = COALESCE(
          (SELECT jsonb_agg(jsonb_build_object('entry', ${ERASED}::text, 'start', 0, 'end', 0))
           FROM jsonb_array_elements("matches")),
          '[]'::jsonb),
        "updatedAt" = ${at}
    WHERE "businessId" = ${businessId}::uuid AND "commentId" = ANY(${commentIds}::uuid[])`;
  const decisions = await tx.moderationDecision.updateMany({
    where: { businessId, commentId: { in: commentIds }, reason: { not: null }, redactedAt: null },
    data: { reason: null, redactedAt: at },
  });
  const appeals = await tx.appeal.updateMany({
    where: { businessId, commentId: { in: commentIds }, reason: { not: null } },
    data: { reason: null },
  });
  return {
    classifications,
    decisionsRedacted: decisions.count,
    appealsRedacted: appeals.count,
  };
}

async function run(
  db: Db,
  businessId: string,
  apply: boolean,
  findComments: (tx: Tx) => Promise<string[]>,
  audit: { action: string; detail: Prisma.InputJsonObject },
): Promise<AnonymiseCounts> {
  return db.$transaction(async (tx) => {
    const at = clockNow();
    const ids = await findComments(tx);
    if (!apply) {
      const related = await countRelated(tx, businessId, ids);
      return {
        applied: false,
        comments: ids.length,
        classifications: related.classifications,
        decisionsRedacted: related.decisions,
        appealsRedacted: related.appeals,
      };
    }
    const changed = await anonymise(tx, businessId, ids, at);
    const counts = { applied: true, comments: ids.length, ...changed };
    await recordAudit(tx, {
      businessId,
      actor: SCRIPT_ACTOR,
      action: audit.action,
      resource: `business:${businessId}`,
      outcome: "success",
      detail: { ...audit.detail, ...counts },
      createdAt: at,
    });
    return counts;
  });
}

// Anonymises comments stored before the cutoff, and their derived rows. Dry-run unless apply.
export async function applyRetention(
  db: Db,
  scope: RetentionScope & { apply: boolean },
): Promise<AnonymiseCounts & { cutoff: string }> {
  const businessId = await requireBusiness(db, scope.businessId);
  const cutoff = cutoffFor(scope.days, scope.now ?? clockNow());
  const counts = await run(
    db,
    businessId,
    scope.apply,
    async (tx) =>
      (
        await tx.comment.findMany({
          where: { businessId, createdAt: { lt: cutoff }, ...notAnonymised },
          select: { id: true },
        })
      ).map((row) => row.id),
    { action: "retention.apply", detail: { days: scope.days, cutoff: cutoff.toISOString() } },
  );
  return { ...counts, cutoff: cutoff.toISOString() };
}

// Erasure on request: every comment with this exact author label in one business. Dry-run unless apply.
export async function eraseAuthor(
  db: Db,
  input: { businessId: string; authorLabel: string; apply: boolean },
): Promise<AnonymiseCounts> {
  const authorLabel = authorSchema.parse(input.authorLabel);
  const businessId = await requireBusiness(db, input.businessId);
  return run(
    db,
    businessId,
    input.apply,
    async (tx) =>
      (
        await tx.comment.findMany({
          where: { businessId, authorLabel },
          select: { id: true },
        })
      ).map((row) => row.id),
    { action: "privacy.erase_author", detail: {} },
  );
}
