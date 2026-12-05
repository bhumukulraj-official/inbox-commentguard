import { describe, expect, it } from "vitest";
import { entryKey, normaliseEntry, validateEntrySet } from "@/domain/word-entry";

const limits = { maxEntries: 200 };

function errorsOf(input: unknown, custom = limits) {
  const result = validateEntrySet(input, custom);
  if (result.ok) throw new Error("expected the entry set to be rejected");
  return result.errors;
}

describe("normaliseEntry", () => {
  it("trims surrounding whitespace and keeps the value as typed", () => {
    expect(normaliseEntry("  Free Followers \t")).toBe("Free Followers");
  });

  it("keeps internal punctuation and spacing (CG-F2-F)", () => {
    expect(normaliseEntry(" don't-buy!! ")).toBe("don't-buy!!");
    expect(normaliseEntry("free  followers")).toBe("free  followers");
  });

  it("compares case-insensitively for duplicates", () => {
    expect(entryKey(" SCAM ")).toBe(entryKey("scam"));
  });
});

describe("validateEntrySet", () => {
  it("accepts valid entries, storing trimmed values and active flags (CG-F2-P)", () => {
    const result = validateEntrySet(
      [
        { value: "  scam ", active: true },
        { value: "free followers", active: false },
        { value: "धोखा", active: true },
      ],
      limits,
    );
    expect(result).toEqual({
      ok: true,
      entries: [
        { value: "scam", active: true },
        { value: "free followers", active: false },
        { value: "धोखा", active: true },
      ],
    });
  });

  it("accepts an empty list", () => {
    expect(validateEntrySet([], limits)).toEqual({ ok: true, entries: [] });
  });

  it("rejects an entry that is empty after trim (CG-F2-F)", () => {
    expect(errorsOf([{ value: "   ", active: true }])).toEqual([
      { field: "entries.0.value", message: expect.stringMatching(/empty/i) },
    ]);
  });

  it("rejects an entry longer than 100 characters after trim (CG-F2-F)", () => {
    expect(errorsOf([{ value: "a".repeat(101), active: true }])[0]?.field).toBe("entries.0.value");
    expect(validateEntrySet([{ value: ` ${"a".repeat(100)} `, active: true }], limits).ok).toBe(
      true,
    );
  });

  it("rejects more entries than the configured limit (CG-F2-F)", () => {
    const three = ["a", "b", "c"].map((value) => ({ value, active: true }));
    expect(errorsOf(three, { maxEntries: 2 })).toEqual([
      { field: "entries", message: expect.stringContaining("2") },
    ]);
  });

  it("rejects duplicates that differ only by case or surrounding spaces (CG-F2-F)", () => {
    const errors = errorsOf([
      { value: "scam", active: true },
      { value: " SCAM ", active: false },
      { value: "Scam", active: true },
    ]);
    expect(errors.map((error) => error.field)).toEqual(["entries.1.value", "entries.2.value"]);
  });

  it("rejects non-text values, missing flags, unknown fields and NUL characters", () => {
    expect(errorsOf([{ value: 5, active: true }])[0]?.field).toBe("entries.0.value");
    expect(errorsOf([{ value: "scam" }])[0]?.field).toBe("entries.0.active");
    expect(errorsOf([{ value: "scam", active: true, regex: true }])[0]?.field).toBe("entries.0");
    expect(errorsOf([{ value: "sc\u0000am", active: true }])[0]?.field).toBe("entries.0.value");
    expect(errorsOf("scam")[0]?.field).toBe("entries");
  });

  it("never echoes entry text in error messages", () => {
    const errors = errorsOf([
      { value: "synthetic-private-entry", active: true },
      { value: "SYNTHETIC-PRIVATE-ENTRY", active: true },
    ]);
    expect(JSON.stringify(errors).toLowerCase()).not.toContain("synthetic-private-entry");
  });
});
