import { z } from "zod";
import { getDb } from "@/server/db";
import { parseBody, protectedRoute } from "@/server/http";
import { idempotencyKeySchema } from "@/server/idempotency";
import { decide } from "@/server/moderation";

const decisionSchema = z.strictObject({
  businessId: z.string().optional(),
  commentId: z.uuid(),
  action: z.enum(["hide", "allow", "unhide"]),
  classificationId: z.uuid(),
  lastDecisionId: z.uuid().nullable(),
  reason: z.string().max(2000).optional(),
  idempotencyKey: idempotencyKeySchema,
});

export const POST = protectedRoute(
  "decision.create",
  async ({ actor, body }) => {
    const input = parseBody(decisionSchema, body);
    return decide(getDb(), actor, {
      commentId: input.commentId,
      action: input.action,
      classificationId: input.classificationId,
      lastDecisionId: input.lastDecisionId,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
    });
  },
  { mutation: true },
);
