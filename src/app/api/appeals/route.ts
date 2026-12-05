import { z } from "zod";
import { authorize } from "@/server/auth/authorize";
import { recordAppeal, resolveAppeal } from "@/server/appeal";
import { getDb } from "@/server/db";
import { parseBody, protectedRoute } from "@/server/http";
import { idempotencyKeySchema } from "@/server/idempotency";

const versioned = {
  businessId: z.string().optional(),
  commentId: z.uuid(),
  classificationId: z.uuid(),
  lastDecisionId: z.uuid().nullable(),
  reason: z.string().max(2000).optional(),
  idempotencyKey: idempotencyKeySchema,
};

const appealSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("record"), ...versioned }),
  z.strictObject({
    action: z.enum(["uphold", "overturn"]),
    appealId: z.uuid(),
    ...versioned,
  }),
]);

export const POST = protectedRoute(
  "appeal.record",
  async ({ actor, body }) => {
    const input = parseBody(appealSchema, body);
    const common = {
      commentId: input.commentId,
      classificationId: input.classificationId,
      lastDecisionId: input.lastDecisionId,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
    };
    if (input.action === "record") return recordAppeal(getDb(), actor, common);
    authorize(actor, "appeal.resolve", { businessId: actor.businessId });
    return resolveAppeal(getDb(), actor, {
      ...common,
      appealId: input.appealId,
      outcome: input.action,
    });
  },
  { mutation: true },
);
