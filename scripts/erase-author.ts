import { parseArgs } from "node:util";
import { createDb } from "@/server/db";
import { eraseAuthor, RetentionInputError, scriptErrorMessage } from "@/server/retention";

// Owner-run erasure on request (§S3, CG-06, flagged for counsel). Dry-run unless --apply.
// The author label is personal data: it is matched exactly and never printed or audited.

async function main() {
  const { values } = parseArgs({
    options: {
      "business-id": { type: "string" },
      author: { type: "string" },
      apply: { type: "boolean", default: false },
    },
  });
  const url = process.env.DATABASE_URL;
  if (!url) throw new RetentionInputError("DATABASE_URL is required");
  const db = createDb(url);
  try {
    const result = await eraseAuthor(db, {
      businessId: values["business-id"] ?? "",
      authorLabel: values.author ?? "",
      apply: values.apply,
    });
    console.log(JSON.stringify(result, null, 2));
    if (!result.applied) console.log("dry run: nothing changed; pass --apply to anonymise.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("erase-author failed:", scriptErrorMessage(error));
  process.exit(1);
});
