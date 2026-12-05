import { beforeEach, describe, expect, it } from "vitest";
import { ACTIONS, type Action } from "@/domain/permissions";
import { moderatorActor, workerActor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { getDb } from "@/server/db";
import { ForbiddenError, UnauthenticatedError } from "@/server/errors";
import { protectedRoute } from "@/server/http";
import { createBusiness, resetDatabase } from "../helpers";
import { apiRequest, createModerator, errorCode, readJson, signedIn } from "../auth-helpers";

const db = getDb();

beforeEach(resetDatabase);

const echoRead = protectedRoute(
  "comment.read",
  async ({ actor }) => ({ businessId: actor.businessId }),
  {
    mutation: false,
  },
);
const echoWrite = protectedRoute("wordlist.edit", async () => ({ ok: true }), { mutation: true });

async function moderatorSession() {
  const business = await createBusiness("Brand A");
  const moderator = await createModerator(business.id);
  return { business, moderator, ...(await signedIn(moderator.id)) };
}

describe("authorize (CG-X-SC1)", () => {
  const moderatorOnly: Action[] = [
    "seed.import",
    "wordlist.edit",
    "decision.create",
    "appeal.record",
    "appeal.resolve",
    "audit.read",
  ];

  it.each(moderatorOnly)("denies worker %s", (action) => {
    expect(() => authorize(workerActor("b1"), action, { businessId: "b1" })).toThrow(
      ForbiddenError,
    );
  });

  it("denies the moderator classification.create so classification always runs as the worker", () => {
    expect(() =>
      authorize(moderatorActor("m1", "b1"), "classification.create", { businessId: "b1" }),
    ).toThrow(ForbiddenError);
  });

  it.each(ACTIONS)("denies anonymous %s", (action) => {
    expect(() => authorize(null, action, { businessId: "b1" })).toThrow(UnauthenticatedError);
  });

  it.each(ACTIONS)("denies %s on another business for both roles", (action) => {
    expect(() => authorize(moderatorActor("m1", "b1"), action, { businessId: "b2" })).toThrow(
      ForbiddenError,
    );
    expect(() => authorize(workerActor("b1"), action, { businessId: "b2" })).toThrow(
      ForbiddenError,
    );
  });
});

describe("protected route wrapper", () => {
  it("returns 401 with the error envelope for an anonymous read", async () => {
    const response = await echoRead(apiRequest("/api/test"));
    expect(response.status).toBe(401);
    const body = await readJson(response);
    expect(errorCode(body)).toBe("unauthenticated");
    expect((body.error as { requestId: string }).requestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("returns 401 for an anonymous mutation before any CSRF check", async () => {
    const response = await echoWrite(apiRequest("/api/test", { method: "POST", body: {} }));
    expect(response.status).toBe(401);
  });

  it("rejects a forged or expired session token", async () => {
    const response = await echoRead(apiRequest("/api/test", { token: "not-a-real-session-token" }));
    expect(response.status).toBe(401);
  });

  it("allows the moderator to read their own business", async () => {
    const { business, token } = await moderatorSession();
    const response = await echoRead(apiRequest("/api/test", { token }));
    expect(response.status).toBe(200);
    expect(await readJson(response)).toEqual({ businessId: business.id });
  });

  it("denies and audits a request naming another business (CG-X-SC1)", async () => {
    const { business, token } = await moderatorSession();
    const other = await createBusiness("Brand B");
    const response = await echoRead(apiRequest(`/api/test?businessId=${other.id}`, { token }));
    expect(response.status).toBe(403);
    const denied = await db.auditEntry.findMany({
      where: { businessId: business.id, outcome: "denied" },
    });
    expect(denied).toHaveLength(1);
    expect(denied[0]?.action).toBe("access.denied");
  });

  it("denies and audits a mutation that names another business in the body", async () => {
    const { token, csrf } = await moderatorSession();
    const other = await createBusiness("Brand B");
    const response = await echoWrite(
      apiRequest("/api/test", { method: "POST", token, csrf, body: { businessId: other.id } }),
    );
    expect(response.status).toBe(403);
    expect(await db.auditEntry.count({ where: { outcome: "denied" } })).toBe(1);
  });

  it("rejects a mutation with a missing or wrong CSRF token and audits it", async () => {
    const { token } = await moderatorSession();
    const missing = await echoWrite(apiRequest("/api/test", { method: "POST", token, body: {} }));
    const wrong = await echoWrite(
      apiRequest("/api/test", { method: "POST", token, csrf: "0".repeat(64), body: {} }),
    );
    expect(missing.status).toBe(403);
    expect(wrong.status).toBe(403);
    expect(await db.auditEntry.count({ where: { outcome: "denied" } })).toBe(2);
  });

  it("rejects a mutation from a foreign origin", async () => {
    const { token, csrf } = await moderatorSession();
    const response = await echoWrite(
      apiRequest("/api/test", {
        method: "POST",
        token,
        csrf,
        body: {},
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(response.status).toBe(403);
  });

  it("rejects a non-JSON body and an oversize body with the envelope", async () => {
    const { token, csrf } = await moderatorSession();
    const wrongType = await echoWrite(
      apiRequest("/api/test", {
        method: "POST",
        token,
        csrf,
        rawBody: "a=b",
        headers: { "content-type": "text/plain" },
      }),
    );
    expect(wrongType.status).toBe(422);
    const huge = await echoWrite(
      apiRequest("/api/test", {
        method: "POST",
        token,
        csrf,
        body: { padding: "x".repeat(70_000) },
      }),
    );
    expect(huge.status).toBe(413);
    expect(errorCode(await readJson(huge))).toBe("payload_too_large");
  });
});
