import { spawnSync } from "node:child_process";
import { beforeEach, describe, expect, it } from "vitest";
import { recordAppeal } from "@/server/appeal";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { getDb } from "@/server/db";
import { decide } from "@/server/moderation";
import {
  ERASED,
  applyRetention,
  countPersonalData,
  eraseAuthor,
  retentionReport,
} from "@/server/retention";
import { saveWordList } from "@/server/word-list";
import { createBusiness, createComment, resetDatabase } from "../helpers";

const db = getDb();
const NOW = new Date("2026-12-05T12:00:00Z");
const OLD = new Date("2025-06-01T00:00:00Z");
const OLD_TEXT = "an old scam comment from the archive";
const NEW_TEXT = "a fresh scam comment";
const HIDE_REASON = "quotes the scam link";
const APPEAL_REASON = "brand wants another look";

beforeEach(resetDatabase);

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `retention-key-${keyCounter.toString().padStart(4, "0")}`;
}

async function moderatedBusiness(name: string, author = "Synthetic Author") {
  const business = await createBusiness(name);
  const actor = moderatorActor(`m-${name}`, business.id);
  await saveWordList(db, actor, {
    baseVersion: null,
    idempotencyKey: key(),
    entries: [{ value: "scam", active: true }],
  });
  const old = await createComment(business.id, { text: OLD_TEXT, authorLabel: author });
  const fresh = await createComment(business.id, { text: NEW_TEXT, authorLabel: "Other Author" });
  await db.comment.update({ where: { id: old.id }, data: { createdAt: OLD } });
  await classifyComments(db, actor, { rerun: false });

  for (const comment of [old, fresh]) {
    const classification = await db.classification.findFirstOrThrow({
      where: { commentId: comment.id },
    });
    const hidden = await decide(db, actor, {
      commentId: comment.id,
      action: "hide",
      classificationId: classification.id,
      lastDecisionId: null,
      reason: HIDE_REASON,
      idempotencyKey: key(),
    });
    await recordAppeal(db, actor, {
      commentId: comment.id,
      classificationId: classification.id,
      lastDecisionId: hidden.decisionId,
      reason: APPEAL_REASON,
      idempotencyKey: key(),
    });
  }
  return { business, old, fresh };
}

async function snapshot(commentId: string) {
  const comment = await db.comment.findUniqueOrThrow({ where: { id: commentId } });
  const classifications = await db.classification.findMany({ where: { commentId } });
  const decisions = await db.moderationDecision.findMany({ where: { commentId } });
  const appeals = await db.appeal.findMany({ where: { commentId } });
  return { comment, classifications, decisions, appeals };
}

function runScript(script: string, args: string[]) {
  return spawnSync("npx", ["tsx", `scripts/${script}.ts`, ...args], {
    encoding: "utf8",
    env: { ...process.env },
    timeout: 60_000,
  });
}

describe("retention report and period counts (§S3 breach readiness)", () => {
  it("counts rows older than the period for one business only", async () => {
    const { business } = await moderatedBusiness("A");
    await moderatedBusiness("B");
    const report = await retentionReport(db, { businessId: business.id, days: 365, now: NOW });
    expect(report.cutoff).toBe("2025-12-05T12:00:00.000Z");
    expect(report.comments).toEqual({ total: 2, olderThanCutoff: 1, anonymised: 0 });
    expect(report.decisionsWithReason).toEqual({ total: 2, olderThanCutoff: 1 });
    expect(report.appealsWithReason).toEqual({ total: 2, olderThanCutoff: 1 });
    expect(report.auditEntries.total).toBeGreaterThan(0);
  });

  it("counts each kind of personal data created in a period", async () => {
    const { business } = await moderatedBusiness("A");
    const counts = await countPersonalData(db, {
      businessId: business.id,
      from: new Date("2025-01-01T00:00:00Z"),
      to: new Date("2025-12-31T00:00:00Z"),
    });
    expect(counts).toMatchObject({ comments: 1, classifications: 0, decisionsWithReason: 0 });
    const all = await countPersonalData(db, {
      businessId: business.id,
      from: new Date("2000-01-01T00:00:00Z"),
      to: new Date("2100-01-01T00:00:00Z"),
    });
    expect(all).toMatchObject({
      comments: 2,
      classifications: 2,
      decisionsWithReason: 2,
      appealsWithReason: 2,
      moderators: 0,
    });
  });
});

describe("retention job", () => {
  it("dry-run reports counts and changes nothing", async () => {
    const { business, old } = await moderatedBusiness("A");
    const before = await snapshot(old.id);
    const auditBefore = await db.auditEntry.count();
    const result = await applyRetention(db, {
      businessId: business.id,
      days: 365,
      now: NOW,
      apply: false,
    });
    expect(result).toMatchObject({ applied: false, comments: 1, classifications: 1 });
    expect(await snapshot(old.id)).toEqual(before);
    expect(await db.auditEntry.count()).toBe(auditBefore);
  });

  it("anonymises only rows older than the period in the target business, keeping IDs and counts", async () => {
    const a = await moderatedBusiness("A");
    const b = await moderatedBusiness("B");
    const oldBefore = await snapshot(a.old.id);
    const freshBefore = await snapshot(a.fresh.id);
    const otherBefore = await snapshot(b.old.id);

    const result = await applyRetention(db, {
      businessId: a.business.id,
      days: 365,
      now: NOW,
      apply: true,
    });
    expect(result).toMatchObject({
      applied: true,
      comments: 1,
      classifications: 1,
      decisionsRedacted: 1,
      appealsRedacted: 1,
    });

    const after = await snapshot(a.old.id);
    expect(after.comment.text).toBe(ERASED);
    expect(after.comment.authorLabel).toBe(ERASED);
    expect(after.comment.status).toBe(oldBefore.comment.status);
    expect(after.comment.postedAt).toEqual(oldBefore.comment.postedAt);
    expect(after.classifications.map((c) => [c.id, c.status, c.wordListVersion])).toEqual(
      oldBefore.classifications.map((c) => [c.id, c.status, c.wordListVersion]),
    );
    const matches = after.classifications[0]?.matches as unknown[];
    expect(matches).toHaveLength((oldBefore.classifications[0]?.matches as unknown[]).length);
    expect(JSON.stringify(matches)).not.toContain("scam");
    expect(after.decisions.map((d) => [d.id, d.decision, d.createdAt])).toEqual(
      oldBefore.decisions.map((d) => [d.id, d.decision, d.createdAt]),
    );
    expect(after.decisions.every((d) => d.reason === null && d.redactedAt !== null)).toBe(true);
    expect(after.appeals.map((x) => [x.id, x.status])).toEqual(
      oldBefore.appeals.map((x) => [x.id, x.status]),
    );
    expect(after.appeals.every((x) => x.reason === null)).toBe(true);

    expect(await snapshot(a.fresh.id)).toEqual(freshBefore);
    expect(await snapshot(b.old.id)).toEqual(otherBefore);

    const audit = await db.auditEntry.findFirstOrThrow({ where: { action: "retention.apply" } });
    expect(audit.businessId).toBe(a.business.id);
    const stored = JSON.stringify(audit);
    for (const secret of [OLD_TEXT, HIDE_REASON, APPEAL_REASON, "Synthetic Author"]) {
      expect(stored).not.toContain(secret);
    }
  });

  it("is idempotent: a second run finds nothing left to anonymise", async () => {
    const { business } = await moderatedBusiness("A");
    await applyRetention(db, { businessId: business.id, days: 365, now: NOW, apply: true });
    const again = await applyRetention(db, {
      businessId: business.id,
      days: 365,
      now: NOW,
      apply: true,
    });
    expect(again).toMatchObject({ comments: 0, decisionsRedacted: 0, appealsRedacted: 0 });
  });
});

describe("author erasure", () => {
  it("touches only the exact author in the target business", async () => {
    const a = await moderatedBusiness("A", "Erase Me");
    const b = await moderatedBusiness("B", "Erase Me");
    const otherAuthor = await snapshot(a.fresh.id);
    const otherBusiness = await snapshot(b.old.id);
    const similar = await createComment(a.business.id, { authorLabel: "erase me" });

    const dry = await eraseAuthor(db, {
      businessId: a.business.id,
      authorLabel: "Erase Me",
      apply: false,
    });
    expect(dry).toMatchObject({ applied: false, comments: 1 });
    expect((await snapshot(a.old.id)).comment.authorLabel).toBe("Erase Me");

    const result = await eraseAuthor(db, {
      businessId: a.business.id,
      authorLabel: "Erase Me",
      apply: true,
    });
    expect(result).toMatchObject({ applied: true, comments: 1, decisionsRedacted: 1 });
    const erased = await snapshot(a.old.id);
    expect(erased.comment.text).toBe(ERASED);
    expect(erased.comment.authorLabel).toBe(ERASED);
    expect(erased.decisions).toHaveLength(1);

    expect(await snapshot(a.fresh.id)).toEqual(otherAuthor);
    expect(await snapshot(b.old.id)).toEqual(otherBusiness);
    expect((await db.comment.findUniqueOrThrow({ where: { id: similar.id } })).authorLabel).toBe(
      "erase me",
    );

    const audit = await db.auditEntry.findFirstOrThrow({
      where: { action: "privacy.erase_author" },
    });
    expect(audit.outcome).toBe("success");
    expect(JSON.stringify(audit)).not.toContain("Erase Me");
    expect(JSON.stringify(audit)).not.toContain(OLD_TEXT);
  });

  it("rejects an empty author label", async () => {
    const { business } = await moderatedBusiness("A");
    await expect(
      eraseAuthor(db, { businessId: business.id, authorLabel: "  ", apply: true }),
    ).rejects.toThrow();
  });
});

describe("admin scripts", () => {
  it("retention-apply is dry-run by default and prints counts only", async () => {
    const { business, old } = await moderatedBusiness("A");
    const dry = runScript("retention-apply", ["--business-id", business.id, "--days", "30"]);
    expect(dry.status).toBe(0);
    expect(dry.stdout).toContain('"applied": false');
    expect((await snapshot(old.id)).comment.text).toBe(OLD_TEXT);

    const applied = runScript("retention-apply", [
      "--business-id",
      business.id,
      "--days",
      "30",
      "--apply",
    ]);
    expect(applied.status).toBe(0);
    expect((await snapshot(old.id)).comment.text).toBe(ERASED);
    for (const output of [dry, applied]) {
      const printed = output.stdout + output.stderr;
      for (const secret of [OLD_TEXT, NEW_TEXT, HIDE_REASON, APPEAL_REASON, "Synthetic Author"]) {
        expect(printed).not.toContain(secret);
      }
    }
  });

  it("erase-author never prints the author label or comment text", async () => {
    const { business, old } = await moderatedBusiness("A", "Erase Me");
    const dry = runScript("erase-author", ["--business-id", business.id, "--author", "Erase Me"]);
    expect(dry.status).toBe(0);
    expect((await snapshot(old.id)).comment.authorLabel).toBe("Erase Me");
    const applied = runScript("erase-author", [
      "--business-id",
      business.id,
      "--author",
      "Erase Me",
      "--apply",
    ]);
    expect(applied.status).toBe(0);
    expect((await snapshot(old.id)).comment.authorLabel).toBe(ERASED);
    for (const output of [dry, applied]) {
      expect(output.stdout + output.stderr).not.toContain("Erase Me");
      expect(output.stdout + output.stderr).not.toContain(OLD_TEXT);
    }
  });

  it("retention-report prints counts for a period", async () => {
    const { business } = await moderatedBusiness("A");
    const result = runScript("retention-report", [
      "--business-id",
      business.id,
      "--from",
      "2000-01-01T00:00:00Z",
      "--to",
      "2100-01-01T00:00:00Z",
    ]);
    expect(result.status).toBe(0);
    const printed = JSON.parse(result.stdout) as { period: { comments: number } };
    expect(printed.period.comments).toBe(2);
    expect(result.stdout).not.toContain(OLD_TEXT);
  });

  it("refuses an unknown business without changing anything", async () => {
    await moderatedBusiness("A");
    const result = runScript("retention-apply", [
      "--business-id",
      "00000000-0000-4000-8000-000000000000",
      "--apply",
    ]);
    expect(result.status).toBe(1);
    expect(await db.comment.count({ where: { text: ERASED } })).toBe(0);
  });
});
