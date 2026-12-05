import { parseArgs } from "node:util";
import { createDb } from "@/server/db";
import { applyRetention, RetentionInputError, scriptErrorMessage } from "@/server/retention";

// Owner-run (§S3). Dry-run unless --apply. Prints counts only, never comment text or labels.
// Until CG-06 names a comment retention period, the default is AUDIT_RETENTION_DAYS (a placeholder).

async function main() {
  const { values } = parseArgs({
    options: {
      "business-id": { type: "string" },
      days: { type: "string" },
      apply: { type: "boolean", default: false },
    },
  });
  const url = process.env.DATABASE_URL;
  if (!url) throw new RetentionInputError("DATABASE_URL is required");
  const days = Number(values.days ?? process.env.AUDIT_RETENTION_DAYS);
  const db = createDb(url);
  try {
    const result = await applyRetention(db, {
      businessId: values["business-id"] ?? "",
      days,
      apply: values.apply,
    });
    console.log(JSON.stringify(result, null, 2));
    if (!result.applied) console.log("dry run: nothing changed; pass --apply to anonymise.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("retention-apply failed:", scriptErrorMessage(error));
  process.exit(1);
});
