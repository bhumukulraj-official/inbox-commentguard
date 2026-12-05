import { verify } from "@node-rs/argon2";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as logoutRoute } from "@/app/api/auth/logout/route";
import { loginRateLimiter } from "@/server/auth/rate-limit";
import { csrfTokenFor, resolveSession } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { createBusiness, resetDatabase } from "../helpers";
import {
  ORIGIN,
  TEST_PASSWORD,
  apiRequest,
  createModerator,
  errorCode,
  readJson,
} from "../auth-helpers";

const db = getDb();

function loginRequest(
  email: string,
  password: string,
  extra: { token?: string; origin?: string } = {},
) {
  return apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
    token: extra.token,
    headers: { origin: extra.origin ?? ORIGIN },
  });
}

function sessionTokenFrom(response: Response): string {
  const header = response.headers.get("set-cookie") ?? "";
  const match = /cg_session=([^;]*)/.exec(header);
  return match?.[1] ?? "";
}

beforeEach(async () => {
  await resetDatabase();
  loginRateLimiter.reset("login:moderator@example.test");
  loginRateLimiter.reset("login:nobody@example.test");
});

describe("moderator login", () => {
  it("stores the password as an Argon2id hash", async () => {
    const business = await createBusiness();
    const moderator = await createModerator(business.id);
    expect(moderator.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(await verify(moderator.passwordHash, TEST_PASSWORD)).toBe(true);
  });

  it("signs in and sets an HttpOnly, Secure, SameSite session cookie", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const response = await loginRoute(loginRequest("Moderator@Example.test", TEST_PASSWORD));
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/cg_session=[A-Za-z0-9_-]{40,}/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(await resolveSession(sessionTokenFrom(response))).not.toBeNull();
  });

  it("gives the same generic message for an unknown email and a wrong password", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const wrong = await readJson(
      await loginRoute(loginRequest("moderator@example.test", "wrong-password-0")),
    );
    const unknown = await readJson(
      await loginRoute(loginRequest("nobody@example.test", TEST_PASSWORD)),
    );
    expect((wrong.error as { message: string }).message).toBe("Email or password is incorrect.");
    expect((unknown.error as { message: string }).message).toBe("Email or password is incorrect.");
  });

  it("audits a failed login for a known account without storing the password", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    await loginRoute(loginRequest("moderator@example.test", "wrong-password-0"));
    const entries = await db.auditEntry.findMany({ where: { action: "auth.login" } });
    expect(entries).toHaveLength(1);
    expect(entries[0]?.outcome).toBe("failed");
    expect(JSON.stringify(entries)).not.toContain("wrong-password-0");
  });

  it("returns 429 after five failed attempts in the window", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      statuses.push(
        (await loginRoute(loginRequest("moderator@example.test", "wrong-password-0"))).status,
      );
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
    const blocked = await loginRoute(loginRequest("moderator@example.test", TEST_PASSWORD));
    expect(blocked.status).toBe(429);
  });

  it("rotates the session at login so the previous token stops working", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const first = sessionTokenFrom(
      await loginRoute(loginRequest("moderator@example.test", TEST_PASSWORD)),
    );
    const second = sessionTokenFrom(
      await loginRoute(loginRequest("moderator@example.test", TEST_PASSWORD, { token: first })),
    );
    expect(second).not.toBe(first);
    expect(await resolveSession(first)).toBeNull();
    expect(await resolveSession(second)).not.toBeNull();
  });

  it("rejects a login posted from another origin", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const response = await loginRoute(
      loginRequest("moderator@example.test", TEST_PASSWORD, { origin: "https://evil.example" }),
    );
    expect(response.status).toBe(403);
    expect(errorCode(await readJson(response))).toBe("csrf_failed");
  });
});

describe("logout", () => {
  it("invalidates the session server-side so the old cookie fails", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const token = sessionTokenFrom(
      await loginRoute(loginRequest("moderator@example.test", TEST_PASSWORD)),
    );
    const response = await logoutRoute(
      apiRequest("/api/auth/logout", {
        method: "POST",
        token,
        csrf: csrfTokenFor(token),
        body: {},
      }),
    );
    expect(response.status).toBe(200);
    expect(await resolveSession(token)).toBeNull();
    const again = await logoutRoute(
      apiRequest("/api/auth/logout", {
        method: "POST",
        token,
        csrf: csrfTokenFor(token),
        body: {},
      }),
    );
    expect(again.status).toBe(401);
  });

  it("refuses logout without the CSRF token", async () => {
    const business = await createBusiness();
    await createModerator(business.id);
    const token = sessionTokenFrom(
      await loginRoute(loginRequest("moderator@example.test", TEST_PASSWORD)),
    );
    const response = await logoutRoute(
      apiRequest("/api/auth/logout", { method: "POST", token, body: {} }),
    );
    expect(response.status).toBe(403);
    expect(errorCode(await readJson(response))).toBe("csrf_failed");
    expect(await resolveSession(token)).not.toBeNull();
  });
});
