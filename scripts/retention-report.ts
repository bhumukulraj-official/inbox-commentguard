import { parseArgs } from "node:util";
import { createDb } from "@/server/db";
import {
  countPersonalData,
  retentionReport,
  RetentionInputError,
  scriptErrorMessage,
} from "@/server/retention";

// Owner-run, read-only (§S3). Counts by age against the retention values, and optionally counts of
// each kind of personal data created in [--from, --to) for breach readiness.

async function main() {
  const { values } = parseArgs({
    options: {
      "business-id": { type: "string" },
      days: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
    },
  });
  const url = process.env.DATABASE_URL;
  if (!url) throw new RetentionInputError("DATABASE_URL is required");
  const businessId = values["business-id"] ?? "";
  const days = Number(values.days ?? process.env.AUDIT_RETENTION_DAYS);
  const db = createDb(url);
  try {
    const retention = await retentionReport(db, { businessId, days });
    const period =
      values.from || values.to
        ? await countPersonalData(db, {
            businessId,
            from: new Date(values.from ?? "invalid"),
            to: new Date(values.to ?? "invalid"),
          })
        : null;
    console.log(
      JSON.stringify(
        {
          retention,
          backupRetentionDays: Number(process.env.BACKUP_RETENTION_DAYS) || null,
          period,
        },
        null,
        2,
      ),
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("retention-report failed:", scriptErrorMessage(error));
  process.exit(1);
});
