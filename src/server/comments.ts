import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import type { Db } from "@/server/db";
import { parsePage } from "@/server/pagination";

export const COMMENT_FIELDS = {
  id: true,
  seedCommentId: true,
  source: true,
  authorLabel: true,
  text: true,
  postedAt: true,
  postRef: true,
  status: true,
} as const;

export async function listComments(db: Db, actor: Actor, params: URLSearchParams) {
  authorize(actor, "comment.read", { businessId: actor.businessId });
  const { page, pageSize, skip, take } = parsePage(params);
  const where = { businessId: actor.businessId };
  const [items, total] = await Promise.all([
    db.comment.findMany({
      where,
      select: COMMENT_FIELDS,
      orderBy: [{ postedAt: "desc" }, { id: "desc" }],
      skip,
      take,
    }),
    db.comment.count({ where }),
  ]);
  return { items, total, page, pageSize };
}
