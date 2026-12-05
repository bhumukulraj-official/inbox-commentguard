import { readFileSync } from "node:fs";
import { createDb } from "@/server/db";

// Synthetic development data only. No credentials: run `npm run create-moderator` for a login.
export const SEED_BUSINESS_ID = "00000000-0000-4000-8000-000000000001";
const SEED_WORDS = ["scam", "free followers", "spam", "धोखा"];

interface FixtureComment {
  seedCommentId: string;
  authorLabel: string;
  text: string;
  postedAt: string;
  postRef?: string;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  const db = createDb(url);
  const fixture = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8")) as {
    comments: FixtureComment[];
  };

  await db.business.upsert({
    where: { id: SEED_BUSINESS_ID },
    update: {},
    create: { id: SEED_BUSINESS_ID, name: "Synthetic Brand (development)" },
  });

  const existingList = await db.wordList.findFirst({ where: { businessId: SEED_BUSINESS_ID } });
  if (!existingList) {
    await db.wordList.create({
      data: {
        businessId: SEED_BUSINESS_ID,
        version: 1,
        status: "active",
        createdBy: "seed",
        entries: { create: SEED_WORDS.map((value) => ({ businessId: SEED_BUSINESS_ID, value })) },
      },
    });
  }

  for (const comment of fixture.comments) {
    await db.comment.upsert({
      where: {
        businessId_seedCommentId: {
          businessId: SEED_BUSINESS_ID,
          seedCommentId: comment.seedCommentId,
        },
      },
      update: {},
      create: {
        businessId: SEED_BUSINESS_ID,
        seedCommentId: comment.seedCommentId,
        source: "synthetic",
        authorLabel: comment.authorLabel,
        text: comment.text,
        postedAt: new Date(comment.postedAt),
        postRef: comment.postRef ?? null,
      },
    });
  }

  const counts = {
    comments: await db.comment.count({ where: { businessId: SEED_BUSINESS_ID } }),
    wordLists: await db.wordList.count({ where: { businessId: SEED_BUSINESS_ID } }),
  };
  console.log(
    `seed complete: ${counts.comments} comments, ${counts.wordLists} word list version(s)`,
  );
  await db.$disconnect();
}

main().catch((error: unknown) => {
  console.error("seed failed:", error instanceof Error ? error.message : "unknown error");
  process.exit(1);
});
