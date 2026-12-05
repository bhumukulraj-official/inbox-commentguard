import { z } from "zod";
import { statusAfterClassification } from "@/domain/comment-state";
import { type Match, findMatches } from "@/domain/matcher";
import type { Actor } from "@/server/auth/actor";
import { workerActor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { recordAudit } from "@/server/audit";
import { now } from "@/server/clock";
import type { Db } from "@/server/db";
import { StaleVersionError } from "@/server/errors";
import { isUniqueViolation } from "@/server/idempotency";
import { logError } from "@/server/log";

export const MAX_SELECTED_COMMENTS = 500;

export interface ClassifyOptions {
  rerun: boolean;
  commentIds?: string[];
  requestId?: string;
}

export interface ClassifyDependencies {
  matcher?: typeof findMatches;
}

export interface ClassifyResult {
  wordListVersion: number | null;
  processed: number;
  flagged: number;
  unflagged: number;
  skipped: number;
  failed: number;
  failedCommentIds: string[];
  reason?: "no_active_entries";
}

const storedMatchesSchema = z.array(
  z.object({ entry: z.string(), start: z.number().int(), end: z.number().int() }),
);

export function parseStoredMatches(value: unknown): Match[] {
  const parsed = storedMatchesSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

function emptyResult(wordListVersion: number | null): ClassifyResult {
  return {
    wordListVersion,
    processed: 0,
    flagged: 0,
    unflagged: 0,
    skipped: 0,
    failed: 0,
    failedCommentIds: [],
  };
}

// CG-F3: a moderator triggers the run; each comment is classified as the worker (GAP-02) in its
// own transaction, so one failure leaves only that comment unclassified and retryable.
export async function classifyComments(
  db: Db,
  actor: Actor,
  options: ClassifyOptions,
  dependencies: ClassifyDependencies = {},
): Promise<ClassifyResult> {
  authorize(actor, "classification.run", { businessId: actor.businessId });
  const businessId = actor.businessId;
  const worker = authorize(workerActor(businessId), "classification.create", { businessId });
  const matcher = dependencies.matcher ?? findMatches;

  const list = await db.wordList.findFirst({
    where: { businessId, status: "active" },
    select: {
      id: true,
      version: true,
      entries: { where: { active: true }, select: { value: true } },
    },
  });
  // CG-04: with no active entries nothing is written and comments stay received.
  if (!list || list.entries.length === 0) {
    return { ...emptyResult(null), reason: "no_active_entries" };
  }
  const entries = list.entries.map((entry) => entry.value);

  const selected = options.commentIds?.slice(0, MAX_SELECTED_COMMENTS);
  const comments = await db.comment.findMany({
    where: {
      businessId,
      ...(selected ? { id: { in: selected } } : options.rerun ? {} : { status: "received" }),
    },
    select: {
      id: true,
      text: true,
      status: true,
      classifications: { where: { wordListVersion: list.version }, select: { id: true } },
    },
    orderBy: [{ postedAt: "asc" }, { id: "asc" }],
  });

  const result = emptyResult(list.version);
  for (const comment of comments) {
    if (comment.classifications.length > 0) {
      result.skipped += 1;
      continue;
    }
    try {
      const flagged = await db.$transaction(async (tx) => {
        const matches = matcher(comment.text, entries);
        const isFlagged = matches.length > 0;
        await tx.classification.create({
          data: {
            businessId,
            commentId: comment.id,
            wordListId: list.id,
            wordListVersion: list.version,
            status: isFlagged ? "flagged" : "unflagged",
            matches: matches.map(({ entry, start, end }) => ({ entry, start, end })),
            createdAt: now(),
          },
        });
        const next = statusAfterClassification(comment.status, isFlagged);
        if (next !== comment.status) {
          const updated = await tx.comment.updateMany({
            where: { id: comment.id, status: comment.status },
            data: { status: next },
          });
          if (updated.count !== 1) throw new StaleVersionError();
        }
        await recordAudit(tx, {
          businessId,
          actor: worker.label,
          action: "classification.create",
          resource: `comment:${comment.id}`,
          outcome: "success",
          detail: {
            wordListVersion: list.version,
            result: isFlagged ? "flagged" : "unflagged",
            matchCount: matches.length,
            status: next,
          },
        });
        return isFlagged;
      });
      result.processed += 1;
      if (flagged) result.flagged += 1;
      else result.unflagged += 1;
    } catch (error) {
      if (isUniqueViolation(error)) {
        result.skipped += 1;
        continue;
      }
      result.failed += 1;
      result.failedCommentIds.push(comment.id);
      logError("classification failed for one comment", error, {
        requestId: options.requestId,
        commentId: comment.id,
      });
    }
  }

  await recordAudit(db, {
    businessId,
    actor: actor.label,
    action: "classification.run",
    resource: `wordlist:v${list.version}`,
    outcome: result.failed > 0 ? "failed" : "success",
    detail: {
      wordListVersion: list.version,
      rerun: options.rerun,
      processed: result.processed,
      flagged: result.flagged,
      unflagged: result.unflagged,
      skipped: result.skipped,
      failed: result.failed,
    },
  });
  return result;
}
