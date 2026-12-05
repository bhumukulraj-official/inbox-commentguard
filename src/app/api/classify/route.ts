import { z } from "zod";
import { MAX_SELECTED_COMMENTS, classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { parseBody, protectedRoute } from "@/server/http";

const classifySchema = z.strictObject({
  businessId: z.string().optional(),
  rerun: z.boolean(),
  commentIds: z.array(z.uuid()).min(1).max(MAX_SELECTED_COMMENTS).optional(),
});

export const POST = protectedRoute(
  "classification.run",
  async ({ actor, body, requestId }) => {
    const { rerun, commentIds } = parseBody(classifySchema, body);
    return classifyComments(getDb(), actor, { rerun, commentIds, requestId });
  },
  { mutation: true },
);
