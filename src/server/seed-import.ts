import { type SeedSource, parseSeedFixture } from "@/domain/seed-fixture";
import type { CommentStatus } from "@/generated/prisma/client";
import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { recordAudit } from "@/server/audit";
import type { Db } from "@/server/db";
import { getEnv } from "@/server/env";
import { ValidationError } from "@/server/errors";
import { readSeedFixtureFile } from "@/server/seed-source";

export interface ImportedComment {
  id: string;
  seedCommentId: string;
  status: CommentStatus;
  created: boolean;
}

export interface SeedImportResult {
  source: SeedSource;
  fixtureId: string | null;
  created: number;
  existing: number;
  comments: ImportedComment[];
}

async function auditFailure(db: Db, actor: Actor, error: ValidationError): Promise<void> {
  await recordAudit(db, {
    businessId: actor.businessId,
    actor: actor.label,
    action: "seed.import",
    resource: "fixture",
    outcome: "failed",
    detail: { errorCount: error.details?.length ?? 0 },
  });
}

// CG-F1: inserts only unseen businessId + seedCommentId rows as `received`; existing rows are
// returned untouched. Validation runs first, so an invalid fixture changes nothing.
export async function importSeed(db: Db, actor: Actor, raw: unknown): Promise<SeedImportResult> {
  authorize(actor, "seed.import", { businessId: actor.businessId });
  const env = getEnv();
  const parsed = parseSeedFixture(raw, {
    maxComments: env.SEED_MAX_COMMENTS,
    maxTextChars: env.SEED_MAX_TEXT_CHARS,
  });
  if (!parsed.ok) {
    const error = new ValidationError(
      parsed.errors,
      "The fixture is invalid. Nothing was changed.",
    );
    await auditFailure(db, actor, error);
    throw error;
  }

  const { fixture } = parsed;
  const businessId = actor.businessId;
  const seedIds = fixture.comments.map((comment) => comment.seedCommentId);

  return db.$transaction(async (tx) => {
    const before = await tx.comment.findMany({
      where: { businessId, seedCommentId: { in: seedIds } },
      select: { seedCommentId: true },
    });
    const existingIds = new Set(before.map((row) => row.seedCommentId));

    // A concurrent import can insert the same IDs after `before` was read; only rows this
    // transaction inserted count as created.
    const inserted = await tx.comment.createManyAndReturn({
      data: fixture.comments
        .filter((comment) => !existingIds.has(comment.seedCommentId))
        .map((comment) => ({ ...comment, businessId, source: fixture.source, status: "received" })),
      skipDuplicates: true,
      select: { seedCommentId: true },
    });
    const insertedIds = new Set(inserted.map((row) => row.seedCommentId));

    const rows = await tx.comment.findMany({
      where: { businessId, seedCommentId: { in: seedIds } },
      select: { id: true, seedCommentId: true, status: true },
    });
    const bySeedId = new Map(rows.map((row) => [row.seedCommentId, row]));
    const comments = seedIds.flatMap((seedCommentId) => {
      const row = bySeedId.get(seedCommentId);
      return row ? [{ ...row, created: insertedIds.has(seedCommentId) }] : [];
    });
    const created = comments.filter((comment) => comment.created).length;
    const result: SeedImportResult = {
      source: fixture.source,
      fixtureId: fixture.fixtureId,
      created,
      existing: comments.length - created,
      comments,
    };

    await recordAudit(tx, {
      businessId,
      actor: actor.label,
      action: "seed.import",
      resource: `fixture:${fixture.fixtureId ?? "unnamed"}`,
      outcome: "success",
      detail: { source: result.source, created: result.created, existing: result.existing },
    });
    return result;
  });
}

export async function importSeedFromFile(db: Db, actor: Actor): Promise<SeedImportResult> {
  authorize(actor, "seed.import", { businessId: actor.businessId });
  let raw: unknown;
  try {
    raw = await readSeedFixtureFile();
  } catch (error) {
    if (error instanceof ValidationError) await auditFailure(db, actor, error);
    throw error;
  }
  return importSeed(db, actor, raw);
}
