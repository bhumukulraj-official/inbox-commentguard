import { listComments } from "@/server/comments";
import { getDb } from "@/server/db";
import { protectedRoute } from "@/server/http";

export const GET = protectedRoute(
  "comment.read",
  async ({ actor, searchParams }) => listComments(getDb(), actor, searchParams),
  { mutation: false },
);
