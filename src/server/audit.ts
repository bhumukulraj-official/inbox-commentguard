import type { Prisma } from "@/generated/prisma/client";
import type { Db, Tx } from "@/server/db";

export interface AuditRecord {
  businessId: string;
  actor: string;
  action: string;
  resource: string;
  outcome: "success" | "denied" | "failed";
  // Counts, IDs and versions only. Never comment text, author labels, matched text or reasons.
  detail?: Prisma.InputJsonObject;
}

export async function recordAudit(client: Db | Tx, record: AuditRecord): Promise<void> {
  await client.auditEntry.create({ data: record });
}
