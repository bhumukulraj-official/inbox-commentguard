import { z } from "zod";
import { getDb } from "@/server/db";
import { NotFoundError } from "@/server/errors";
import { parseBody, protectedRoute } from "@/server/http";
import { idempotencyKeySchema } from "@/server/idempotency";
import { getActiveWordList, getWordListVersion, saveWordList } from "@/server/word-list";

const versionParam = z.coerce.number().int().positive().max(1_000_000);

const saveSchema = z.strictObject({
  businessId: z.string().optional(),
  baseVersion: z.number().int().positive().nullable(),
  idempotencyKey: idempotencyKeySchema,
  entries: z.unknown(),
});

export const GET = protectedRoute(
  "wordlist.read",
  async ({ actor, searchParams }) => {
    const requested = searchParams.get("version");
    if (requested === null) {
      return (await getActiveWordList(getDb(), actor)) ?? { version: null, entries: [] };
    }
    const version = versionParam.safeParse(requested);
    const list = version.success ? await getWordListVersion(getDb(), actor, version.data) : null;
    if (!list) throw new NotFoundError("That word-list version does not exist.");
    return list;
  },
  { mutation: false },
);

export const POST = protectedRoute(
  "wordlist.edit",
  async ({ actor, body }) => {
    const { baseVersion, idempotencyKey, entries } = parseBody(saveSchema, body);
    return saveWordList(getDb(), actor, { baseVersion, idempotencyKey, entries });
  },
  { mutation: true },
);
