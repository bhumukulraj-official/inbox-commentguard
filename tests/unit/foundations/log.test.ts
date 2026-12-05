import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REDACTED, logError, logger, redact, setLogSink } from "@/server/log";

const lines: string[] = [];
let restore: ((line: string) => void) | undefined;

beforeEach(() => {
  lines.length = 0;
  restore = setLogSink((line) => lines.push(line));
});

afterEach(() => {
  if (restore) setLogSink(restore);
});

describe("structured logger", () => {
  it("writes one JSON line with level, time, message and request ID", () => {
    logger.warn("access denied", { requestId: "req-12345678" });
    const entry = JSON.parse(lines[0] ?? "{}") as Record<string, unknown>;
    expect(entry).toMatchObject({
      level: "warn",
      message: "access denied",
      requestId: "req-12345678",
    });
    expect(typeof entry.time).toBe("string");
  });

  it("redacts text and authorLabel at any nesting depth", () => {
    logger.warn("nested", {
      comment: { text: "synthetic secret comment", meta: [{ authorLabel: "Synthetic Person" }] },
      deep: { a: { b: { c: { text: "deeper synthetic text" } } } },
    });
    const line = lines[0] ?? "";
    expect(line).not.toContain("synthetic secret comment");
    expect(line).not.toContain("Synthetic Person");
    expect(line).not.toContain("deeper synthetic text");
    expect(line).toContain(REDACTED);
  });

  it.each([
    "text",
    "authorLabel",
    "matches",
    "password",
    "token",
    "cookie",
    "authorization",
    "reason",
    "email",
  ])("drops the sensitive key %s", (key) => {
    expect(redact({ [key]: "synthetic-sensitive-value" })).toEqual({ [key]: REDACTED });
  });

  it("matches sensitive keys regardless of case and separators", () => {
    expect(redact({ Author_Label: "x", PASSWORD_HASH: "y", "set-cookie": "z" })).toEqual({
      Author_Label: REDACTED,
      PASSWORD_HASH: REDACTED,
      "set-cookie": REDACTED,
    });
  });

  it("logs only the error class and code, never the driver message", () => {
    const error = Object.assign(new Error("duplicate key value (text)=(synthetic comment body)"), {
      code: "P2002",
    });
    logError("insert failed", error, { requestId: "req-12345678" });
    const line = lines[0] ?? "";
    expect(line).not.toContain("synthetic comment body");
    expect(JSON.parse(line)).toMatchObject({ errorName: "Error", errorCode: "P2002" });
  });
});
