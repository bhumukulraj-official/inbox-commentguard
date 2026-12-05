import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "@/server/env";

const valid = {
  APP_ORIGIN: "http://localhost:3000",
  DATABASE_URL: "postgresql://user:fake-password@localhost:5432/commentguard",
  SESSION_SECRET: "fake-session-secret-for-tests-only-0123456789",
  SEED_FIXTURE_PATH: "fixtures/seed-comments.synthetic.json",
  SEED_MAX_COMMENTS: "500",
  SEED_MAX_TEXT_CHARS: "2000",
  WORD_LIST_MAX_ENTRIES: "200",
  MATCHING_MODE: "literal_case_insensitive",
  RECLASSIFY_ON_LIST_CHANGE: "false",
  MODERATION_REASON_REQUIRED: "true",
  AUDIT_RETENTION_DAYS: "365",
  BACKUP_RETENTION_DAYS: "7",
  LOG_LEVEL: "info",
};

function failureOf(source: Record<string, string | undefined>): EnvError {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof EnvError) return error;
    throw error;
  }
  throw new Error("expected parseEnv to fail");
}

describe("env schema", () => {
  it("accepts a complete valid environment and converts numbers and flags", () => {
    const env = parseEnv(valid);
    expect(env.SEED_MAX_COMMENTS).toBe(500);
    expect(env.RECLASSIFY_ON_LIST_CHANGE).toBe(false);
    expect(env.MODERATION_REASON_REQUIRED).toBe(true);
  });

  it("fails startup when DATABASE_URL is missing and names it", () => {
    const error = failureOf({ ...valid, DATABASE_URL: undefined });
    expect(error.invalidNames).toEqual(["DATABASE_URL"]);
    expect(error.message).toContain("DATABASE_URL");
  });

  it("rejects any MATCHING_MODE other than literal_case_insensitive (ADR-004)", () => {
    const error = failureOf({ ...valid, MATCHING_MODE: "regex" });
    expect(error.invalidNames).toEqual(["MATCHING_MODE"]);
    expect(error.message).not.toContain("regex");
  });

  it("rejects a non-numeric SEED_MAX_COMMENTS without echoing the value", () => {
    const error = failureOf({ ...valid, SEED_MAX_COMMENTS: "lots-and-lots" });
    expect(error.invalidNames).toEqual(["SEED_MAX_COMMENTS"]);
    expect(error.message).not.toContain("lots-and-lots");
  });

  it("rejects automatic re-classification because CG-04 fixes it to false", () => {
    const error = failureOf({ ...valid, RECLASSIFY_ON_LIST_CHANGE: "true" });
    expect(error.invalidNames).toEqual(["RECLASSIFY_ON_LIST_CHANGE"]);
  });

  it("never prints secret values when several names are invalid", () => {
    const error = failureOf({
      ...valid,
      SESSION_SECRET: "short",
      DATABASE_URL: "mysql://secret-host",
    });
    expect(error.invalidNames).toEqual(["DATABASE_URL", "SESSION_SECRET"]);
    expect(error.message).not.toContain("short");
    expect(error.message).not.toContain("secret-host");
  });
});
