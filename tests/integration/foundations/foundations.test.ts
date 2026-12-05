import { beforeEach, describe, expect, it } from "vitest";
import { GET as liveRoute } from "@/app/api/health/live/route";
import { GET as readyRoute } from "@/app/api/health/ready/route";
import { proxy } from "@/proxy";
import { createDb, getDb } from "@/server/db";
import { ConflictError } from "@/server/errors";
import { isDatabaseReady } from "@/server/health";
import { runIdempotent } from "@/server/idempotency";
import { createBusiness, resetDatabase } from "../helpers";
import { apiRequest } from "../auth-helpers";

const db = getDb();

beforeEach(resetDatabase);

describe("idempotency helper", () => {
  it("replays the original result and creates one row for a repeated key (CG-F4-F support)", async () => {
    const business = await createBusiness();
    const scope = { businessId: business.id, actor: "moderator:m1", route: "test.audit" };
    let runs = 0;
    const work = async (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => {
      runs += 1;
      await tx.auditEntry.create({
        data: {
          businessId: business.id,
          actor: "moderator:m1",
          action: "test",
          resource: "r",
          outcome: "success",
        },
      });
      return { created: runs };
    };
    const first = await runIdempotent(db, scope, "key-12345678", { a: 1 }, work);
    const second = await runIdempotent(db, scope, "key-12345678", { a: 1 }, work);
    expect(first).toEqual({ result: { created: 1 }, replayed: false });
    expect(second).toEqual({ result: { created: 1 }, replayed: true });
    expect(runs).toBe(1);
    expect(await db.auditEntry.count()).toBe(1);
    expect(await db.idempotencyKey.count()).toBe(1);
  });

  it("rejects the same key with a different payload", async () => {
    const business = await createBusiness();
    const scope = { businessId: business.id, actor: "moderator:m1", route: "test.audit" };
    await runIdempotent(db, scope, "key-12345678", { a: 1 }, async () => ({ ok: true }));
    await expect(
      runIdempotent(db, scope, "key-12345678", { a: 2 }, async () => ({ ok: true })),
    ).rejects.toThrow(ConflictError);
  });

  it("stores nothing when the work fails, so a retry runs again", async () => {
    const business = await createBusiness();
    const scope = { businessId: business.id, actor: "moderator:m1", route: "test.audit" };
    await expect(
      runIdempotent(db, scope, "key-12345678", {}, async () => {
        throw new Error("synthetic failure");
      }),
    ).rejects.toThrow("synthetic failure");
    expect(await db.idempotencyKey.count()).toBe(0);
    const retry = await runIdempotent(db, scope, "key-12345678", {}, async () => ({ ok: true }));
    expect(retry.replayed).toBe(false);
  });
});

describe("health routes", () => {
  it("reports liveness without touching the database", async () => {
    const response = liveRoute();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("reports readiness when the database is reachable", async () => {
    const response = await readyRoute();
    expect(response.status).toBe(200);
  });

  it("reports not ready when the database is down", async () => {
    const unreachable = createDb("postgresql://cg@127.0.0.1:1/unreachable");
    expect(await isDatabaseReady(unreachable)).toBe(false);
    await unreachable.$disconnect();
  });
});

describe("proxy headers", () => {
  it("sets the security headers, a nonce CSP and a request ID", () => {
    const response = proxy(apiRequest("/comments"));
    const csp = response.headers.get("content-security-policy") ?? "";
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("uses a fresh nonce per request", () => {
    const first = proxy(apiRequest("/comments")).headers.get("content-security-policy");
    const second = proxy(apiRequest("/comments")).headers.get("content-security-policy");
    expect(first).not.toBe(second);
  });

  it("grants no CORS access to an unknown origin", () => {
    const response = proxy(
      apiRequest("/api/comments", { headers: { origin: "https://evil.example" } }),
    );
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    expect(response.headers.get("access-control-allow-credentials")).toBeNull();
  });
});
