import { readFileSync } from "node:fs";
import { Client } from "pg";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as decisionsRoute } from "@/app/api/decisions/route";
import { recordAppeal } from "@/server/appeal";
import { listAuditEntries } from "@/server/audit";
import { moderatorActor } from "@/server/auth/actor";
import { classifyComments } from "@/server/classify";
import { setClock } from "@/server/clock";
import { getDb } from "@/server/db";
import { StaleVersionError } from "@/server/errors";
import { decide } from "@/server/moderation";
import { importSeed } from "@/server/seed-import";
import { saveWordList } from "@/server/word-list";
import { createBusiness, resetDatabase } from "../helpers";
import { apiRequest, createModerator, readJson, signedIn } from "../auth-helpers";
import { databaseName } from "./barrier";

const db = getDb();
const fixture: unknown = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8"));

beforeEach(resetDatabase);

let keyCounter = 0;
function key() {
  keyCounter += 1;
  return `resilience-key-${keyCounter.toString().padStart(5, "0")}`;
}

async function flagged() {
  const business = await createBusiness();
  const moderator = await createModerator(business.id);
  const actor = moderatorActor(moderator.id, business.id);
  await importSeed(db, actor, fixture);
  await saveWordList(db, actor, {
    baseVersion: null,
    idempotencyKey: key(),
    entries: [{ value: "scam", active: true }],
  });
  await classifyComments(db, actor, { rerun: false });
  const comment = await db.comment.findFirstOrThrow({
    where: { businessId: business.id, status: "queued" },
    orderBy: { seedCommentId: "asc" },
  });
  const classification = await db.classification.findFirstOrThrow({
    where: { commentId: comment.id },
  });
  return { business, moderator, actor, comment, classificationId: classification.id };
}

describe("superseded classification (CG-F4-F, CG-X-VR1)", () => {
  it("a decision based on a classification superseded by a list edit and re-run returns 409 with state unchanged", async () => {
    const setup = await flagged();
    const list = await db.wordList.findFirstOrThrow({
      where: { businessId: setup.business.id, status: "active" },
    });
    await saveWordList(db, setup.actor, {
      baseVersion: list.version,
      idempotencyKey: key(),
      entries: [
        { value: "scam", active: true },
        { value: "alert", active: true },
      ],
    });
    await classifyComments(db, setup.actor, { rerun: true });
    const before = await db.comment.findUniqueOrThrow({ where: { id: setup.comment.id } });

    await expect(
      decide(db, setup.actor, {
        commentId: setup.comment.id,
        action: "hide",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: "old view",
        idempotencyKey: key(),
      }),
    ).rejects.toMatchObject({ status: 409, code: "stale_version" });
    expect(await db.comment.findUniqueOrThrow({ where: { id: setup.comment.id } })).toEqual(before);
    expect(await db.moderationDecision.count({ where: { commentId: setup.comment.id } })).toBe(0);
  });
});

describe("mid-transaction failure (§S6)", () => {
  afterEach(async () => {
    await db.$executeRawUnsafe(`DROP TRIGGER IF EXISTS cg_test_fail_appeal_audit ON "AuditEntry"`);
    await db.$executeRawUnsafe(`DROP FUNCTION IF EXISTS cg_test_fail_appeal_audit()`);
  });

  it("an appeal whose audit write fails leaves no appeal, no status change and no key", async () => {
    const setup = await flagged();
    const hidden = await decide(db, setup.actor, {
      commentId: setup.comment.id,
      action: "hide",
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: "hide",
      idempotencyKey: key(),
    });
    await db.$executeRawUnsafe(`
      CREATE FUNCTION cg_test_fail_appeal_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.action = 'appeal.record' THEN RAISE EXCEPTION 'injected audit failure'; END IF;
        RETURN NEW;
      END; $$`);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER cg_test_fail_appeal_audit BEFORE INSERT ON "AuditEntry"
      FOR EACH ROW EXECUTE FUNCTION cg_test_fail_appeal_audit()`);
    const idempotencyKey = key();
    await expect(
      recordAppeal(db, setup.actor, {
        commentId: setup.comment.id,
        classificationId: setup.classificationId,
        lastDecisionId: hidden.decisionId,
        reason: "appeal",
        idempotencyKey,
      }),
    ).rejects.toThrow();
    expect(await db.appeal.count({ where: { commentId: setup.comment.id } })).toBe(0);
    expect((await db.comment.findUniqueOrThrow({ where: { id: setup.comment.id } })).status).toBe(
      "hidden_or_allowed",
    );
    expect(await db.idempotencyKey.count({ where: { key: idempotencyKey } })).toBe(0);
  });
});

describe("database outage (DEPLOYMENT.md incident runbook, §S5)", () => {
  const name = databaseName();
  async function admin(sql: string) {
    const client = new Client({ connectionString: process.env.TEST_DATABASE_ADMIN_URL });
    await client.connect();
    try {
      await client.query(sql);
    } finally {
      await client.end();
    }
  }
  async function outage() {
    await admin(`ALTER DATABASE "${name}" WITH ALLOW_CONNECTIONS false`);
    await admin(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}' AND pid <> pg_backend_pid()`,
    );
  }
  async function recover() {
    await admin(`ALTER DATABASE "${name}" WITH ALLOW_CONNECTIONS true`);
  }

  afterEach(recover);

  it("fails with the standard envelope during the outage, leaves nothing partial, and the retry succeeds once", async () => {
    const setup = await flagged();
    const session = await signedIn(setup.moderator.id);
    const body = {
      commentId: setup.comment.id,
      action: "hide",
      classificationId: setup.classificationId,
      lastDecisionId: null,
      reason: "during outage",
      idempotencyKey: key(),
    };
    const request = () =>
      decisionsRoute(
        apiRequest("/api/decisions", {
          method: "POST",
          token: session.token,
          csrf: session.csrf,
          body,
        }),
      );

    await outage();
    const failed = await request();
    const failedBody = await readJson(failed);
    expect(failed.status).toBeGreaterThanOrEqual(500);
    expect(failedBody.error).toMatchObject({
      code: expect.any(String),
      requestId: expect.any(String),
    });
    expect(JSON.stringify(failedBody)).not.toMatch(/postgres|ECONN|terminat|at\s/i);
    await recover();

    expect(await db.moderationDecision.count({ where: { commentId: setup.comment.id } })).toBe(0);
    expect((await db.comment.findUniqueOrThrow({ where: { id: setup.comment.id } })).status).toBe(
      "queued",
    );
    const retried = await request();
    expect(retried.status).toBe(200);
    const replayed = await request();
    expect(await readJson(replayed)).toEqual(await readJson(retried.clone()));
    expect(await db.moderationDecision.count({ where: { commentId: setup.comment.id } })).toBe(1);
  });

  it("classification interrupted by an outage leaves comments retryable and a later run fills the gap without duplicates", async () => {
    const business = await createBusiness();
    const actor = moderatorActor("outage", business.id);
    await importSeed(db, actor, fixture);
    await saveWordList(db, actor, {
      baseVersion: null,
      idempotencyKey: key(),
      entries: [{ value: "scam", active: true }],
    });
    await outage();
    await expect(classifyComments(db, actor, { rerun: false })).rejects.toThrow();
    await recover();
    const afterOutage = await db.classification.count({ where: { businessId: business.id } });
    const retry = await classifyComments(db, actor, { rerun: false });
    const total = await db.classification.count({ where: { businessId: business.id } });
    expect(total).toBe((fixture as { comments: unknown[] }).comments.length);
    expect(retry.processed).toBe(total - afterOutage);
  });
});

describe("audit ordering under an injected clock (CG-X-AU1)", () => {
  it("orders entries by timestamp then ID, newest first, even when timestamps tie", async () => {
    const fixed = new Date("2026-12-01T10:00:00.000Z");
    const restore = setClock(() => fixed);
    try {
      const business = await createBusiness();
      const actor = moderatorActor("clock", business.id);
      await importSeed(db, actor, fixture);
      for (let version = 0; version < 4; version += 1) {
        await saveWordList(db, actor, {
          baseVersion: version === 0 ? null : version,
          idempotencyKey: key(),
          entries: [{ value: `word ${version}`, active: true }],
        });
      }
      const rows = await db.auditEntry.findMany({ where: { businessId: business.id } });
      expect(rows.length).toBeGreaterThanOrEqual(5);
      expect(rows.every((row) => row.createdAt.getTime() === fixed.getTime())).toBe(true);

      const listed = await listAuditEntries(db, actor, new URLSearchParams("pageSize=100"));
      const expected = [...rows]
        .sort(
          (a, b) =>
            b.createdAt.getTime() - a.createdAt.getTime() ||
            (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
        )
        .map((row) => row.id);
      expect(listed.items.map((row) => row.id)).toEqual(expected);
    } finally {
      restore();
    }
  });
});

describe("no false success (§S5)", () => {
  it("a stale decision is reported as an error, never as success", async () => {
    const setup = await flagged();
    await decide(db, setup.actor, {
      commentId: setup.comment.id,
      action: "allow",
      classificationId: setup.classificationId,
      lastDecisionId: null,
      idempotencyKey: key(),
    });
    await expect(
      decide(db, setup.actor, {
        commentId: setup.comment.id,
        action: "hide",
        classificationId: setup.classificationId,
        lastDecisionId: null,
        reason: "late",
        idempotencyKey: key(),
      }),
    ).rejects.toBeInstanceOf(StaleVersionError);
  });
});
