import { describe, expect, it } from "vitest";
import { parseSeedFixture } from "@/domain/seed-fixture";
import { ENTRY_MAX_CHARS, entryKey, normaliseEntry, validateEntrySet } from "@/domain/word-entry";
import { StaleVersionError } from "@/server/errors";
import { MAX_PAGE_NUMBER, MAX_PAGE_SIZE, parsePage } from "@/server/pagination";
import { assertCurrentVersion } from "@/server/version-guard";

const LIMITS = { maxComments: 3, maxTextChars: 10 };

function comment(index: number, text = "hello") {
  return {
    seedCommentId: `c-${index}`,
    authorLabel: "Synthetic User",
    text,
    postedAt: "2026-11-01T09:00:00Z",
  };
}

function fixture(count: number, text?: string) {
  return {
    source: "synthetic",
    comments: Array.from({ length: count }, (_, index) => comment(index, text)),
  };
}

describe("seed fixture limits (CG-F1-F, CG-03)", () => {
  it.each([
    [LIMITS.maxComments - 1, true],
    [LIMITS.maxComments, true],
    [LIMITS.maxComments + 1, false],
  ])("%i comments against a limit of 3 → accepted=%s", (count, ok) => {
    expect(parseSeedFixture(fixture(count), LIMITS).ok).toBe(ok);
  });

  it.each([
    [LIMITS.maxTextChars - 1, true],
    [LIMITS.maxTextChars, true],
    [LIMITS.maxTextChars + 1, false],
  ])("text of %i characters against a limit of 10 → accepted=%s", (length, ok) => {
    expect(parseSeedFixture(fixture(1, "x".repeat(length)), LIMITS).ok).toBe(ok);
  });

  it("counts characters, not UTF-16 units, so 10 emoji fit a 10-character limit", () => {
    expect(parseSeedFixture(fixture(1, "😀".repeat(10)), LIMITS).ok).toBe(true);
    expect(parseSeedFixture(fixture(1, "😀".repeat(11)), LIMITS).ok).toBe(false);
  });

  it("keeps an optional fixture ID and defaults it to null", () => {
    const withId = parseSeedFixture({ ...fixture(1), fixtureId: "fixture-1" }, LIMITS);
    const without = parseSeedFixture(fixture(1), LIMITS);
    expect(withId.ok && withId.fixture.fixtureId).toBe("fixture-1");
    expect(without.ok && without.fixture.fixtureId).toBeNull();
  });

  it("rejects an empty comment list", () => {
    expect(parseSeedFixture(fixture(0), LIMITS).ok).toBe(false);
  });
});

describe("word entry normalisation edge cases (CG-F2-F, CG-04)", () => {
  it("trims tabs, newlines and non-breaking spaces at the edges only", () => {
    expect(normaliseEntry("\t\u00a0free  money\n")).toBe("free  money");
  });

  it("does not trim zero-width characters", () => {
    expect(normaliseEntry("\u200bscam")).toBe("\u200bscam");
  });

  it("treats a zero-width-only entry as non-empty text", () => {
    expect(validateEntrySet([{ value: "\u200b", active: true }], { maxEntries: 5 }).ok).toBe(true);
  });

  it("treats entries that differ only in case or edge spaces as duplicates", () => {
    expect(entryKey(" Scam\t")).toBe(entryKey("sCAM"));
    const result = validateEntrySet(
      [
        { value: "Scam", active: true },
        { value: "\u00a0scam ", active: false },
      ],
      { maxEntries: 5 },
    );
    expect(result).toMatchObject({ ok: false, errors: [{ field: "entries.1.value" }] });
  });

  it("does not treat a composed and a decomposed accent as duplicates (no normalisation)", () => {
    const result = validateEntrySet(
      [
        { value: "café", active: true },
        { value: "cafe\u0301", active: true },
      ],
      { maxEntries: 5 },
    );
    expect(result.ok).toBe(true);
  });

  it.each([
    [ENTRY_MAX_CHARS - 1, true],
    [ENTRY_MAX_CHARS, true],
    [ENTRY_MAX_CHARS + 1, false],
  ])("an entry of %i emoji → accepted=%s", (count, ok) => {
    const result = validateEntrySet([{ value: "😀".repeat(count), active: true }], {
      maxEntries: 5,
    });
    expect(result.ok).toBe(ok);
  });

  it.each([
    [4, true],
    [5, true],
    [6, false],
  ])("%i entries against a limit of 5 → accepted=%s", (count, ok) => {
    const entries = Array.from({ length: count }, (_, index) => ({
      value: `entry ${index}`,
      active: true,
    }));
    expect(validateEntrySet(entries, { maxEntries: 5 }).ok).toBe(ok);
  });
});

describe("pagination bounds (§S6)", () => {
  it.each([
    ["page=0", 1],
    ["page=-3", 1],
    ["page=abc", 1],
    ["page=2.5", 1],
    [`page=${MAX_PAGE_NUMBER + 1}`, MAX_PAGE_NUMBER],
    ["page=3", 3],
  ])("%s → page %i", (query, page) => {
    expect(parsePage(new URLSearchParams(query)).page).toBe(page);
  });

  it("computes skip from page and size", () => {
    expect(parsePage(new URLSearchParams("page=3&pageSize=20"))).toEqual({
      page: 3,
      pageSize: 20,
      skip: 40,
      take: 20,
    });
  });

  it("caps the default size and floors a zero size", () => {
    expect(parsePage(new URLSearchParams(), 500).pageSize).toBe(MAX_PAGE_SIZE);
    expect(parsePage(new URLSearchParams("pageSize=0")).pageSize).toBe(1);
  });
});

describe("version guard (CG-F4-F)", () => {
  it("passes on equal versions and throws a stale error on any mismatch", () => {
    expect(() => assertCurrentVersion("a", "a")).not.toThrow();
    expect(() => assertCurrentVersion(null, null)).not.toThrow();
    expect(() => assertCurrentVersion("a", "b")).toThrow(StaleVersionError);
    expect(() => assertCurrentVersion(null, "b")).toThrow(StaleVersionError);
  });
});
