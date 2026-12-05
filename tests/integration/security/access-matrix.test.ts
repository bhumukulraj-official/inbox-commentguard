import { beforeEach, describe, expect, it } from "vitest";
import { POST as appealsRoute } from "@/app/api/appeals/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { POST as classifyRoute } from "@/app/api/classify/route";
import { GET as commentsRoute } from "@/app/api/comments/route";
import { POST as decisionsRoute } from "@/app/api/decisions/route";
import { POST as seedRoute } from "@/app/api/seed/route";
import { GET as wordListGet, POST as wordListPost } from "@/app/api/word-list/route";
import { recordAppeal, resolveAppeal } from "@/server/appeal";
import { listAuditEntries } from "@/server/audit";
import { workerActor } from "@/server/auth/actor";
import { getDb } from "@/server/db";
import { ForbiddenError } from "@/server/errors";
import { decide } from "@/server/moderation";
import { importSeedFromFile } from "@/server/seed-import";
import { saveWordList } from "@/server/word-list";
import { resetDatabase } from "../helpers";
import { apiRequest, errorCode, readJson } from "../auth-helpers";
import { key, populatedBusiness } from "./setup";

const db = getDb();
type Route = (request: ReturnType<typeof apiRequest>) => Promise<Response>;

beforeEach(resetDatabase);

// PILOT_SPEC "Roles and permissions": every route below needs a signed-in moderator.
function protectedRoutes(a: Awaited<ReturnType<typeof populatedBusiness>>) {
  const versioned = {
    commentId: a.comment.id,
    classificationId: a.classification.id,
    lastDecisionId: a.decisionId,
    reason: "synthetic reason",
  };
  return [
    { name: "read comments", route: commentsRoute as Route, method: "GET", path: "/api/comments" },
    {
      name: "read the word list",
      route: wordListGet as Route,
      method: "GET",
      path: "/api/word-list",
    },
    {
      name: "edit the word list",
      route: wordListPost as Route,
      method: "POST",
      path: "/api/word-list",
      body: {
        baseVersion: a.list.version,
        idempotencyKey: key(),
        entries: [{ value: "x", active: true }],
      },
    },
    {
      name: "replace the seed",
      route: seedRoute as Route,
      method: "POST",
      path: "/api/seed",
      body: {},
    },
    {
      name: "run classification",
      route: classifyRoute as Route,
      method: "POST",
      path: "/api/classify",
      body: { rerun: false },
    },
    {
      name: "hide",
      route: decisionsRoute as Route,
      method: "POST",
      path: "/api/decisions",
      body: { ...versioned, action: "hide", idempotencyKey: key() },
    },
    {
      name: "allow",
      route: decisionsRoute as Route,
      method: "POST",
      path: "/api/decisions",
      body: { ...versioned, action: "allow", idempotencyKey: key() },
    },
    {
      name: "unhide",
      route: decisionsRoute as Route,
      method: "POST",
      path: "/api/decisions",
      body: { ...versioned, action: "unhide", idempotencyKey: key() },
    },
    {
      name: "record an appeal",
      route: appealsRoute as Route,
      method: "POST",
      path: "/api/appeals",
      body: { ...versioned, action: "record", idempotencyKey: key() },
    },
    {
      name: "resolve an appeal",
      route: appealsRoute as Route,
      method: "POST",
      path: "/api/appeals",
      body: { ...versioned, action: "uphold", appealId: a.appealId, idempotencyKey: key() },
    },
    {
      name: "sign out",
      route: logoutRoute as Route,
      method: "POST",
      path: "/api/auth/logout",
      body: {},
    },
  ];
}

describe("anonymous visitor (CG-X-SC1, CG-F1-F … CG-F4-F)", () => {
  it("anonymous cannot call any protected route and gets 401 with no data", async () => {
    const a = await populatedBusiness("Brand A");
    for (const entry of protectedRoutes(a)) {
      const response = await entry.route(
        apiRequest(entry.path, { method: entry.method, body: entry.body }),
      );
      const body = await readJson(response);
      expect(response.status, entry.name).toBe(401);
      expect(errorCode(body), entry.name).toBe("unauthenticated");
      expect(JSON.stringify(body), entry.name).not.toContain(a.comment.text);
    }
  });

  it("anonymous cannot use a forged or expired-looking session cookie", async () => {
    const response = await commentsRoute(
      apiRequest("/api/comments", { token: "forged-session-value-0000000000000000" }),
    );
    expect(response.status).toBe(401);
  });
});

describe("worker service actor (GAP-02, CG-F3-F)", () => {
  it("worker cannot edit the word list, replace the seed, hide, allow, unhide, or record or resolve an appeal", async () => {
    const a = await populatedBusiness("Brand A");
    const worker = workerActor(a.business.id);
    const versioned = {
      commentId: a.comment.id,
      classificationId: a.classification.id,
      lastDecisionId: a.decisionId,
      reason: "worker attempt",
      idempotencyKey: key(),
    };
    const attempts: Array<[string, () => Promise<unknown>]> = [
      [
        "edit the word list",
        () =>
          saveWordList(db, worker, {
            baseVersion: a.list.version,
            idempotencyKey: key(),
            entries: [{ value: "x", active: true }],
          }),
      ],
      ["replace the seed", () => importSeedFromFile(db, worker)],
      ["hide", () => decide(db, worker, { ...versioned, action: "hide" })],
      ["allow", () => decide(db, worker, { ...versioned, action: "allow" })],
      ["unhide", () => decide(db, worker, { ...versioned, action: "unhide" })],
      ["record an appeal", () => recordAppeal(db, worker, versioned)],
      [
        "resolve an appeal",
        () => resolveAppeal(db, worker, { ...versioned, appealId: a.appealId, outcome: "uphold" }),
      ],
      ["read the audit trail", () => listAuditEntries(db, worker, new URLSearchParams())],
    ];
    const decisionsBefore = await db.moderationDecision.count();
    for (const [name, attempt] of attempts) {
      await expect(attempt(), `worker ${name}`).rejects.toBeInstanceOf(ForbiddenError);
    }
    expect(await db.moderationDecision.count()).toBe(decisionsBefore);
    expect(await db.wordList.count({ where: { businessId: a.business.id } })).toBe(1);
  });
});

describe("CSRF and origin (§S1)", () => {
  it("moderator cannot change anything without the CSRF token, with a wrong token or from another origin", async () => {
    const a = await populatedBusiness("Brand A");
    const mutations = protectedRoutes(a).filter((entry) => entry.method === "POST");
    for (const entry of mutations) {
      const variants: Array<{ csrf?: string; headers: Record<string, string> }> = [
        { headers: {} },
        { csrf: "wrong-token", headers: {} },
        { csrf: a.csrf, headers: { origin: "https://evil.example" } },
      ];
      for (const variant of variants) {
        const response = await entry.route(
          apiRequest(entry.path, {
            method: "POST",
            token: a.token,
            csrf: variant.csrf,
            headers: variant.headers,
            body: entry.body,
          }),
        );
        expect(response.status, `${entry.name} ${JSON.stringify(variant)}`).toBe(403);
        expect(errorCode(await readJson(response))).toBe("csrf_failed");
      }
    }
    expect(await db.moderationDecision.count({ where: { businessId: a.business.id } })).toBe(1);
    expect(await db.wordList.count({ where: { businessId: a.business.id } })).toBe(1);
  });

  it("records an audit entry for each denied attempt by a signed-in moderator", async () => {
    const a = await populatedBusiness("Brand A");
    const before = await db.auditEntry.count({ where: { action: "access.denied" } });
    await seedRoute(apiRequest("/api/seed", { method: "POST", token: a.token, body: {} }));
    await seedRoute(
      apiRequest("/api/seed", {
        method: "POST",
        token: a.token,
        csrf: a.csrf,
        body: { businessId: "00000000-0000-4000-8000-000000000999" },
      }),
    );
    const denied = await db.auditEntry.findMany({
      where: { action: "access.denied" },
      orderBy: { createdAt: "asc" },
    });
    expect(denied.length - before).toBe(2);
    for (const row of denied) {
      expect(row.actor).toBe(a.actor.label);
      expect(row.outcome).toBe("denied");
    }
  });
});
