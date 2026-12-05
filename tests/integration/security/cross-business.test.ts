import { beforeEach, describe, expect, it } from "vitest";
import { POST as appealsRoute } from "@/app/api/appeals/route";
import { POST as classifyRoute } from "@/app/api/classify/route";
import { GET as commentsRoute } from "@/app/api/comments/route";
import { POST as decisionsRoute } from "@/app/api/decisions/route";
import { POST as seedRoute } from "@/app/api/seed/route";
import { GET as wordListGet, POST as wordListPost } from "@/app/api/word-list/route";
import { listAuditEntries } from "@/server/audit";
import { getDb } from "@/server/db";
import { getModerationState, listModerationQueue } from "@/server/moderation";
import { getWordListVersion } from "@/server/word-list";
import { resetDatabase } from "../helpers";
import { apiRequest, readJson } from "../auth-helpers";
import { key, populatedBusiness } from "./setup";

const db = getDb();

beforeEach(resetDatabase);

async function twoBusinesses() {
  const a = await populatedBusiness("Brand A");
  const b = await populatedBusiness("Brand B");
  return { a, b };
}

function idsOf(a: Awaited<ReturnType<typeof populatedBusiness>>) {
  return [a.business.id, a.comment.id, a.classification.id, a.decisionId, a.appealId];
}

async function rowCounts(businessId: string) {
  const where = { businessId };
  return {
    comments: await db.comment.count({ where }),
    wordLists: await db.wordList.count({ where }),
    wordEntries: await db.wordEntry.count({ where }),
    classifications: await db.classification.count({ where }),
    decisions: await db.moderationDecision.count({ where }),
    appeals: await db.appeal.count({ where }),
    audit: await db.auditEntry.count({ where }),
  };
}

describe("cross-business reads (CG-X-SC1)", () => {
  it("moderator of B cannot read A's comments, classifications or word list through the API", async () => {
    const { a, b } = await twoBusinesses();
    for (const request of [
      apiRequest("/api/comments?pageSize=100", { token: b.token }),
      apiRequest("/api/word-list", { token: b.token }),
      apiRequest(`/api/word-list?version=${a.list.version}`, { token: b.token }),
    ]) {
      const route = request.nextUrl.pathname === "/api/comments" ? commentsRoute : wordListGet;
      const response = await route(request);
      const text = JSON.stringify(await readJson(response));
      expect(response.status).toBeLessThan(500);
      for (const id of idsOf(a)) expect(text).not.toContain(id);
    }
  });

  it("moderator of B cannot name business A in a query or body (403, never data)", async () => {
    const { a, b } = await twoBusinesses();
    const read = await commentsRoute(
      apiRequest(`/api/comments?businessId=${a.business.id}`, { token: b.token }),
    );
    expect(read.status).toBe(403);
    expect(JSON.stringify(await readJson(read))).not.toContain(a.comment.text);

    const writes: Array<[typeof seedRoute, string, Record<string, unknown>]> = [
      [seedRoute, "/api/seed", {}],
      [classifyRoute, "/api/classify", { rerun: true }],
      [
        wordListPost,
        "/api/word-list",
        { baseVersion: a.list.version, idempotencyKey: key(), entries: [] },
      ],
    ];
    for (const [route, path, body] of writes) {
      const response = await route(
        apiRequest(path, {
          method: "POST",
          token: b.token,
          csrf: b.csrf,
          body: { ...body, businessId: a.business.id },
        }),
      );
      expect(response.status, path).toBe(403);
    }
  });

  it("moderator of B cannot see A's queue, decisions, appeals or audit entries", async () => {
    const { a, b } = await twoBusinesses();
    for (const view of ["queued", "decided", "appealed"] as const) {
      const page = await listModerationQueue(db, b.actor, view, new URLSearchParams());
      const text = JSON.stringify(page);
      for (const id of idsOf(a)) expect(text, view).not.toContain(id);
    }
    const audit = await listAuditEntries(db, b.actor, new URLSearchParams("pageSize=100"));
    expect(audit.items.length).toBeGreaterThan(0);
    const auditText = JSON.stringify(audit);
    for (const id of idsOf(a)) expect(auditText).not.toContain(id);
    await expect(getModerationState(db, b.actor, a.comment.id)).rejects.toMatchObject({
      status: 404,
    });
    expect(await getWordListVersion(db, b.actor, 999)).toBeNull();
  });
});

describe("cross-business writes (CG-X-SC1, CG-F4-F)", () => {
  it("moderator of B cannot decide, appeal, resolve or classify A's rows; A's rows are unchanged", async () => {
    const { a, b } = await twoBusinesses();
    const before = await rowCounts(a.business.id);
    const commentBefore = await db.comment.findUniqueOrThrow({ where: { id: a.comment.id } });
    const versioned = {
      commentId: a.comment.id,
      classificationId: a.classification.id,
      lastDecisionId: a.decisionId,
      reason: "cross-business attempt",
    };
    const attempts: Array<[typeof decisionsRoute, string, Record<string, unknown>]> = [
      [decisionsRoute, "/api/decisions", { ...versioned, action: "unhide" }],
      [decisionsRoute, "/api/decisions", { ...versioned, action: "hide" }],
      [appealsRoute, "/api/appeals", { ...versioned, action: "record" }],
      [appealsRoute, "/api/appeals", { ...versioned, action: "uphold", appealId: a.appealId }],
      [appealsRoute, "/api/appeals", { ...versioned, action: "overturn", appealId: a.appealId }],
    ];
    for (const [route, path, body] of attempts) {
      const response = await route(
        apiRequest(path, {
          method: "POST",
          token: b.token,
          csrf: b.csrf,
          body: { ...body, idempotencyKey: key() },
        }),
      );
      expect([403, 404], `${path} ${String(body.action)}`).toContain(response.status);
      expect(JSON.stringify(await readJson(response))).not.toContain(a.comment.text);
    }

    const classify = await classifyRoute(
      apiRequest("/api/classify", {
        method: "POST",
        token: b.token,
        csrf: b.csrf,
        body: { rerun: true, commentIds: [a.comment.id] },
      }),
    );
    expect(classify.status).toBe(200);
    expect(await readJson(classify)).toMatchObject({ processed: 0 });

    expect(await rowCounts(a.business.id)).toEqual({ ...before });
    expect(await db.comment.findUniqueOrThrow({ where: { id: a.comment.id } })).toEqual(
      commentBefore,
    );
  });
});
