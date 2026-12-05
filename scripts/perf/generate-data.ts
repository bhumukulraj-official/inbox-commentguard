import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { moderatorActor } from "@/server/auth/actor";
import { hashPassword } from "@/server/auth/password";
import { recordAppeal } from "@/server/appeal";
import { classifyComments } from "@/server/classify";
import { createDb } from "@/server/db";
import { decide, getModerationState } from "@/server/moderation";
import { saveWordList } from "@/server/word-list";
import { PERF_EMAIL, PERF_PASSWORD, disposableDatabaseUrl } from "./disposable";

// Fills a disposable perf database with synthetic data at a chosen size, through the real
// services, so classification, decisions, appeals and audit entries look like pilot use.

const BASE_TERMS = ["scam", "spam", "free followers", "fake", "धोखा", "fraud", "bot", "clickbait"];

const FILLER = [
  "This serum changed my skin, thank you",
  "Delivery took 3 days and the packaging was great",
  "Ce produit est génial, merci",
  "यह उत्पाद अच्छा है",
  "Is there a discount code for the festive sale",
  "Colour range looks lovely on camera",
  "Ordered twice, both arrived on time",
];

// Deterministic, so two runs at the same size produce the same data.
function sequence(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

function syntheticText(index: number, random: () => number, entries: string[]): string {
  const parts: string[] = [];
  const length = random() < 0.05 ? 40 : 1 + Math.floor(random() * 4);
  for (let part = 0; part < length; part += 1) {
    parts.push(FILLER[Math.floor(random() * FILLER.length)] ?? "");
  }
  if (random() < 0.3) {
    const entry = entries[Math.floor(random() * entries.length)] ?? "scam";
    parts.splice(Math.floor(random() * parts.length), 0, entry.toUpperCase());
  }
  return `${parts.join(". ")} (synthetic perf comment ${index})`.slice(0, 2000);
}

async function main() {
  const { values } = parseArgs({
    options: { comments: { type: "string" }, entries: { type: "string" } },
  });
  const commentCount = Number(values.comments ?? 500);
  const entryCount = Number(values.entries ?? 200);
  const db = createDb(disposableDatabaseUrl());
  const random = sequence(57);
  try {
    const tables = await db.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
    const names = tables.map((row) => `"${row.tablename}"`).join(", ");
    if (names) await db.$executeRawUnsafe(`TRUNCATE ${names} CASCADE`);

    const business = await db.business.create({ data: { name: "Synthetic Perf Brand" } });
    const moderator = await db.moderator.create({
      data: {
        businessId: business.id,
        email: PERF_EMAIL,
        passwordHash: await hashPassword(PERF_PASSWORD),
      },
    });
    const actor = moderatorActor(moderator.id, business.id);

    const entries = [
      ...BASE_TERMS,
      ...Array.from(
        { length: Math.max(entryCount - BASE_TERMS.length, 0) },
        (_, index) => `synthetic term ${String(index).padStart(3, "0")}`,
      ),
    ].slice(0, entryCount);
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: randomUUID(),
      entries: entries.map((value) => ({ value, active: true })),
    });

    const start = Date.parse("2026-11-01T00:00:00Z");
    await db.comment.createMany({
      data: Array.from({ length: commentCount }, (_, index) => ({
        businessId: business.id,
        seedCommentId: `perf-${String(index).padStart(5, "0")}`,
        source: "synthetic" as const,
        authorLabel: `Synthetic Perf User ${index % 97}`,
        text: syntheticText(index, random, entries),
        postedAt: new Date(start + index * 60_000),
      })),
    });

    const classifyStarted = performance.now();
    const classified = await classifyComments(db, actor, { rerun: false });
    const classifyMs = Math.round(performance.now() - classifyStarted);

    const queued = await db.comment.findMany({
      where: { businessId: business.id, status: "queued" },
      select: { id: true },
      orderBy: { postedAt: "asc" },
    });
    let hidden = 0;
    let allowed = 0;
    let appealed = 0;
    for (const [index, comment] of queued.entries()) {
      if (index % 3 === 2) continue;
      const state = await getModerationState(db, actor, comment.id);
      const action = index % 3 === 0 ? "hide" : "allow";
      const result = await decide(db, actor, {
        commentId: comment.id,
        action,
        classificationId: state.latestClassificationId ?? "",
        lastDecisionId: state.lastDecisionId,
        reason: "synthetic perf reason",
        idempotencyKey: randomUUID(),
      });
      if (action === "allow") {
        allowed += 1;
        continue;
      }
      hidden += 1;
      if (index % 15 === 0) {
        await recordAppeal(db, actor, {
          commentId: comment.id,
          classificationId: state.latestClassificationId ?? "",
          lastDecisionId: result.decisionId,
          reason: "synthetic perf appeal",
          idempotencyKey: randomUUID(),
        });
        appealed += 1;
      }
    }

    const auditEntries = await db.auditEntry.count({ where: { businessId: business.id } });
    console.log(
      JSON.stringify(
        {
          businessId: business.id,
          comments: commentCount,
          entries: entries.length,
          classified,
          classifyInProcessMs: classifyMs,
          hidden,
          allowed,
          appealed,
          stillQueued: queued.length - hidden - allowed,
          auditEntries,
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
  console.error("generate-data failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
