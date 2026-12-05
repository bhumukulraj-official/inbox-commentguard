import type { Prisma } from "@/generated/prisma/client";
import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { now } from "@/server/clock";
import type { Db, Tx } from "@/server/db";
import { parsePage } from "@/server/pagination";

export interface AuditRecord {
  businessId: string;
  actor: string;
  action: string;
  resource: string;
  outcome: "success" | "denied" | "failed";
  // Counts, IDs and versions only. Never comment text, author labels, matched text or reasons.
  detail?: Prisma.InputJsonObject;
  createdAt?: Date;
}

// Pass the caller's transaction so the audit entry commits or rolls back with the change it records.
export async function recordAudit(client: Db | Tx, record: AuditRecord): Promise<void> {
  await client.auditEntry.create({ data: { ...record, createdAt: record.createdAt ?? now() } });
}

// CG-05: the moderator may read the audit trail for their own business.
export async function listAuditEntries(db: Db, actor: Actor, params: URLSearchParams) {
  authorize(actor, "audit.read", { businessId: actor.businessId });
  const { page, pageSize, skip, take } = parsePage(params);
  const where = { businessId: actor.businessId };
  const [items, total] = await Promise.all([
    db.auditEntry.findMany({
      where,
      select: {
        id: true,
        createdAt: true,
        actor: true,
        action: true,
        resource: true,
        outcome: true,
        detail: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
    }),
    db.auditEntry.count({ where }),
  ]);
  return { items, total, page, pageSize };
}
