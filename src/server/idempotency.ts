import { createHash } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { Db, Tx } from "@/server/db";
import { ConflictError } from "@/server/errors";

export const idempotencyKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,100}$/, "Use 8-100 letters, digits, dashes or underscores.");

export interface IdempotencyScope {
  businessId: string;
  actor: string;
  route: string;
}

function hashPayload(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function findStored(db: Db, scope: IdempotencyScope, key: string) {
  return db.idempotencyKey.findUnique({
    where: {
      businessId_actor_scope_key: {
        businessId: scope.businessId,
        actor: scope.actor,
        scope: scope.route,
        key,
      },
    },
  });
}

function replay<T>(stored: { requestHash: string; responseBody: unknown }, requestHash: string): T {
  if (stored.requestHash !== requestHash) {
    throw new ConflictError("This idempotency key was already used for a different request.");
  }
  return stored.responseBody as T;
}

// Runs `work` in one transaction and stores its result under the key, so a replay returns the
// original result and creates no second row. Failed attempts store nothing and may be retried.
export async function runIdempotent<T extends Prisma.InputJsonValue>(
  db: Db,
  scope: IdempotencyScope,
  key: string | undefined,
  payload: unknown,
  work: (tx: Tx) => Promise<T>,
): Promise<{ result: T; replayed: boolean }> {
  const requestHash = hashPayload(payload);
  if (key) {
    const stored = await findStored(db, scope, key);
    if (stored) return { result: replay<T>(stored, requestHash), replayed: true };
  }
  try {
    return await db.$transaction(async (tx) => {
      const result = await work(tx);
      if (key) {
        await tx.idempotencyKey.create({
          data: {
            businessId: scope.businessId,
            actor: scope.actor,
            scope: scope.route,
            key,
            requestHash,
            responseStatus: 200,
            responseBody: result,
          },
        });
      }
      return { result, replayed: false };
    });
  } catch (error) {
    if (key && isUniqueViolation(error)) {
      const stored = await findStored(db, scope, key);
      if (stored) return { result: replay<T>(stored, requestHash), replayed: true };
    }
    throw error;
  }
}
