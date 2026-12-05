import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { createBusiness, createComment, createWordList, resetDatabase } from "../helpers";

const db = getDb();

beforeEach(resetDatabase);

async function classify(
  businessId: string,
  commentId: string,
  wordListId: string,
  version: number,
) {
  return db.classification.create({
    data: {
      businessId,
      commentId,
      wordListId,
      wordListVersion: version,
      status: "flagged",
      matches: [],
    },
  });
}

async function seedDecisionAndAudit() {
  const business = await createBusiness();
  const comment = await createComment(business.id);
  const list = await createWordList(business.id, ["scam"]);
  const classification = await classify(business.id, comment.id, list.id, 1);
  const decision = await db.moderationDecision.create({
    data: {
      businessId: business.id,
      commentId: comment.id,
      classificationId: classification.id,
      decision: "hide",
      reason: "synthetic reason",
      actor: "moderator:test",
    },
  });
  const audit = await db.auditEntry.create({
    data: {
      businessId: business.id,
      actor: "moderator:test",
      action: "decision.create",
      resource: `comment:${comment.id}`,
      outcome: "success",
    },
  });
  return { business, comment, decision, audit };
}

describe("comment constraints", () => {
  it("rejects a second comment with the same seed ID in one business (CG-F1-F)", async () => {
    const business = await createBusiness();
    await createComment(business.id, { seedCommentId: "c-001" });
    await expect(createComment(business.id, { seedCommentId: "c-001" })).rejects.toThrow();
  });

  it("allows the same seed ID in a different business", async () => {
    const first = await createBusiness("Brand A");
    const second = await createBusiness("Brand B");
    await createComment(first.id, { seedCommentId: "c-001" });
    await expect(createComment(second.id, { seedCommentId: "c-001" })).resolves.toBeTruthy();
  });

  it("rejects comment text over the CG-03 bound of 2000 characters (CG-F1-F)", async () => {
    const business = await createBusiness();
    await expect(createComment(business.id, { text: "x".repeat(2001) })).rejects.toThrow();
    await expect(createComment(business.id, { text: "x".repeat(2000) })).resolves.toBeTruthy();
  });

  it("rejects blank comment text (CG-F1-F)", async () => {
    const business = await createBusiness();
    await expect(createComment(business.id, { text: "   " })).rejects.toThrow();
  });

  it("rejects a status outside the documented lifecycle", async () => {
    const business = await createBusiness();
    const comment = await createComment(business.id);
    await expect(
      db.$executeRawUnsafe(
        `UPDATE "Comment" SET "status" = 'published' WHERE "id" = $1::uuid`,
        comment.id,
      ),
    ).rejects.toThrow();
  });

  it("rejects a comment that points at a missing business", async () => {
    await expect(createComment(randomUUID())).rejects.toThrow();
  });
});

describe("word list constraints", () => {
  it("rejects a duplicate entry that differs only by case and surrounding spaces (CG-F2-F)", async () => {
    const business = await createBusiness();
    await expect(createWordList(business.id, ["Scam", "  scam "])).rejects.toThrow();
  });

  it("rejects a blank entry and an entry over 100 characters (CG-F2-F)", async () => {
    const business = await createBusiness();
    await expect(createWordList(business.id, ["   "])).rejects.toThrow();
    await expect(createWordList(business.id, ["x".repeat(101)])).rejects.toThrow();
  });

  it("allows only one active list per business", async () => {
    const business = await createBusiness();
    await createWordList(business.id, ["scam"], 1);
    await expect(createWordList(business.id, ["spam"], 2)).rejects.toThrow();
  });

  it("rejects a repeated version number for one business", async () => {
    const business = await createBusiness();
    await createWordList(business.id, ["scam"], 1);
    await expect(
      db.wordList.create({
        data: {
          businessId: business.id,
          version: 1,
          status: "superseded",
          createdBy: "moderator:test",
        },
      }),
    ).rejects.toThrow();
  });
});

describe("classification constraints", () => {
  it("rejects a second classification for the same comment and list version (CG-F3-F)", async () => {
    const business = await createBusiness();
    const comment = await createComment(business.id);
    const list = await createWordList(business.id, ["scam"]);
    await classify(business.id, comment.id, list.id, 1);
    await expect(classify(business.id, comment.id, list.id, 1)).rejects.toThrow();
  });

  it("rejects a classification for a missing comment", async () => {
    const business = await createBusiness();
    const list = await createWordList(business.id, ["scam"]);
    await expect(classify(business.id, randomUUID(), list.id, 1)).rejects.toThrow();
  });
});

describe("append-only decisions and audit (CG-X-AU1)", () => {
  it("rejects UPDATE of a moderation decision", async () => {
    const { decision } = await seedDecisionAndAudit();
    await expect(
      db.moderationDecision.update({ where: { id: decision.id }, data: { decision: "allow" } }),
    ).rejects.toThrow(/append-only/);
  });

  it("rejects DELETE of a moderation decision", async () => {
    const { decision } = await seedDecisionAndAudit();
    await expect(db.moderationDecision.delete({ where: { id: decision.id } })).rejects.toThrow(
      /append-only/,
    );
  });

  it("permits only a one-time retention redaction of the decision reason", async () => {
    const { decision } = await seedDecisionAndAudit();
    const redacted = await db.moderationDecision.update({
      where: { id: decision.id },
      data: { reason: null, redactedAt: new Date("2026-12-01T00:00:00Z") },
    });
    expect(redacted.decision).toBe("hide");
    await expect(
      db.moderationDecision.update({
        where: { id: decision.id },
        data: { redactedAt: new Date() },
      }),
    ).rejects.toThrow(/append-only/);
  });

  it("rejects UPDATE and DELETE of an audit entry", async () => {
    const { audit } = await seedDecisionAndAudit();
    await expect(
      db.auditEntry.update({ where: { id: audit.id }, data: { outcome: "denied" } }),
    ).rejects.toThrow(/append-only/);
    await expect(db.auditEntry.delete({ where: { id: audit.id } })).rejects.toThrow(/append-only/);
  });
});

describe("appeal constraints", () => {
  it("allows only one open appeal per comment (CG-05)", async () => {
    const business = await createBusiness();
    const comment = await createComment(business.id);
    const open = {
      businessId: business.id,
      commentId: comment.id,
      reason: "synthetic appeal",
      createdBy: "moderator:test",
    };
    await db.appeal.create({ data: open });
    await expect(db.appeal.create({ data: open })).rejects.toThrow();
  });
});
