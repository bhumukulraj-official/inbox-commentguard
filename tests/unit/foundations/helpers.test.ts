import { describe, expect, it } from "vitest";
import { createRateLimiter } from "@/server/auth/rate-limit";
import { StaleVersionError } from "@/server/errors";
import { MAX_PAGE_SIZE, parsePage } from "@/server/pagination";
import { requestIdFrom } from "@/server/request-id";
import { buildCsp, securityHeaders } from "@/server/security-headers";
import { assertCurrentVersion } from "@/server/version-guard";

describe("pagination", () => {
  it("caps page size at the hard limit", () => {
    expect(parsePage(new URLSearchParams("pageSize=100000")).take).toBe(MAX_PAGE_SIZE);
  });

  it("falls back to defaults for negative, non-numeric and huge values", () => {
    expect(parsePage(new URLSearchParams("page=-3&pageSize=abc"))).toEqual({
      page: 1,
      pageSize: 50,
      skip: 0,
      take: 50,
    });
    expect(parsePage(new URLSearchParams("page=99999999999")).page).toBe(1);
  });

  it("computes skip from page and size", () => {
    expect(parsePage(new URLSearchParams("page=3&pageSize=20"))).toEqual({
      page: 3,
      pageSize: 20,
      skip: 40,
      take: 20,
    });
  });
});

describe("version guard", () => {
  it("throws a stale-version error on mismatch (CG-F4-F)", () => {
    expect(() => assertCurrentVersion("classification-a", "classification-b")).toThrow(
      StaleVersionError,
    );
  });

  it("passes when versions match, including null", () => {
    expect(() => assertCurrentVersion(null, null)).not.toThrow();
    expect(() => assertCurrentVersion(3, 3)).not.toThrow();
  });
});

describe("request ID", () => {
  it("keeps a safe incoming ID and replaces an unsafe one", () => {
    expect(requestIdFrom(new Headers({ "x-request-id": "abc-12345678" }))).toBe("abc-12345678");
    const replaced = requestIdFrom(new Headers({ "x-request-id": "<script>alert(1)</script>" }));
    expect(replaced).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and opens again after the window", () => {
    let time = 0;
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000, now: () => time });
    expect([limiter.hit("k"), limiter.hit("k"), limiter.hit("k")]).toEqual([true, true, false]);
    time = 1000;
    expect(limiter.hit("k")).toBe(true);
  });
});

describe("security headers", () => {
  it("uses a nonce and strict-dynamic, with no unsafe-inline for scripts", () => {
    const csp = buildCsp({ nonce: "abc", development: false, https: true });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("sends HSTS and upgrade-insecure-requests only over HTTPS", () => {
    expect(
      securityHeaders({ nonce: "n", development: false, https: true })["Strict-Transport-Security"],
    ).toBeDefined();
    const plain = securityHeaders({ nonce: "n", development: false, https: false });
    expect(plain["Strict-Transport-Security"]).toBeUndefined();
    expect(plain["Content-Security-Policy"]).not.toContain("upgrade-insecure-requests");
  });

  it("always sets nosniff, referrer and frame restrictions", () => {
    expect(securityHeaders({ nonce: "n", development: false, https: false })).toMatchObject({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
    });
  });
});
