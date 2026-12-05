import { describe, expect, it } from "vitest";
import { findMatches, foldForMatch, highlightSegments } from "@/domain/matcher";

// No property-testing library is approved (PLAN), so a seeded generator drives repeatable runs.
function generator(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const ALPHABET = [
  ..."abcABCsSxX ",
  ".",
  ",",
  "!",
  "\t",
  "\n",
  "\u00a0",
  "स",
  "्",
  "क",
  "É",
  "é",
  "İ",
  "ß",
  "😀",
  "\u200b",
];

function randomString(next: () => number, maxLength: number): string {
  const length = Math.floor(next() * (maxLength + 1));
  let out = "";
  for (let index = 0; index < length; index += 1) {
    out += ALPHABET[Math.floor(next() * ALPHABET.length)];
  }
  return out;
}

function uniqueByFold(entries: string[]): string[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = foldForMatch(entry.trim());
    if (key.length === 0 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Reference: check every offset directly, independent of indexOf.
function referenceMatches(text: string, entries: string[]) {
  const folded = foldForMatch(text);
  const found: Array<{ entry: string; start: number; end: number }> = [];
  for (const raw of uniqueByFold(entries)) {
    const entry = raw.trim();
    const needle = foldForMatch(entry);
    for (let start = 0; start + needle.length <= folded.length; start += 1) {
      if (folded.slice(start, start + needle.length) === needle) {
        found.push({ entry, start, end: start + needle.length });
      }
    }
  }
  return found;
}

function key(match: { entry: string; start: number; end: number }) {
  return `${match.start}:${match.end}:${match.entry}`;
}

const CASES = Array.from({ length: 300 }, (_, index) => {
  const next = generator(index + 1);
  const text = randomString(next, 40);
  const entries = Array.from({ length: 1 + Math.floor(next() * 4) }, () => randomString(next, 3));
  if (text.length > 2 && next() < 0.6) {
    const start = Math.floor(next() * (text.length - 1));
    entries.push(text.slice(start, start + 2).toUpperCase());
  }
  return { text, entries };
});

// A two-letter alphabet makes self-overlapping occurrences ("aa" in "aaa") common.
const OVERLAP_CASES = Array.from({ length: 100 }, (_, index) => {
  const next = generator(1000 + index);
  const pick = (length: number) =>
    Array.from({ length }, () => (next() < 0.5 ? "a" : "A")).join("") + (next() < 0.2 ? "b" : "");
  return {
    text: pick(5 + Math.floor(next() * 10)),
    entries: [pick(1 + Math.floor(next() * 3))],
  };
});

describe("matcher properties over seeded inputs (CG-X-MT1)", () => {
  it("records every overlapping occurrence of the same entry (GAP-03)", () => {
    expect(findMatches("aaaa", ["aa"])).toEqual([
      { entry: "aa", start: 0, end: 2 },
      { entry: "aa", start: 1, end: 3 },
      { entry: "aa", start: 2, end: 4 },
    ]);
    for (const { text, entries } of OVERLAP_CASES) {
      const actual = findMatches(text, entries).map(key).sort();
      const expected = referenceMatches(text, entries).map(key).sort();
      expect(actual, JSON.stringify({ text, entries })).toEqual(expected);
    }
  });

  it("every match slices back to a case-insensitive equal of its entry", () => {
    for (const { text, entries } of CASES) {
      for (const match of findMatches(text, entries)) {
        expect(foldForMatch(text.slice(match.start, match.end)), JSON.stringify(match)).toBe(
          foldForMatch(match.entry),
        );
      }
    }
  });

  it("finds exactly the occurrences a direct scan finds, overlaps included", () => {
    for (const { text, entries } of CASES) {
      const actual = findMatches(text, entries).map(key).sort();
      const expected = referenceMatches(text, entries).map(key).sort();
      expect(actual, JSON.stringify({ text, entries })).toEqual(expected);
    }
  });

  it("does not depend on entry order once duplicates are removed (CG-04)", () => {
    for (const { text, entries } of CASES) {
      const unique = uniqueByFold(entries);
      expect(findMatches(text, [...unique].reverse())).toEqual(findMatches(text, unique));
    }
  });

  it("returns nothing for an empty list or blank entries", () => {
    for (const { text } of CASES) {
      expect(findMatches(text, [])).toEqual([]);
      expect(findMatches(text, ["", "   ", "\t\n"])).toEqual([]);
    }
  });

  it("returns matches sorted by start offset", () => {
    for (const { text, entries } of CASES) {
      const starts = findMatches(text, entries).map((match) => match.start);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    }
  });

  it("highlight segments always rebuild the original text", () => {
    for (const { text, entries } of CASES) {
      const segments = highlightSegments(text, findMatches(text, entries));
      expect(segments.map((segment) => segment.text).join("")).toBe(text);
    }
  });
});

describe("matcher inputs named in TESTING_STRATEGY (CG-X-MT1)", () => {
  it("ignores case changes in both text and entry", () => {
    expect(findMatches("FREE Money", ["free money"])).toEqual([
      { entry: "free money", start: 0, end: 10 },
    ]);
  });

  it("matches inside larger words (literal substring, no word boundaries)", () => {
    expect(findMatches("scammers", ["scam"])).toEqual([{ entry: "scam", start: 0, end: 4 }]);
  });

  it("treats punctuation literally", () => {
    expect(findMatches("buy now!!", ["now!"])).toEqual([{ entry: "now!", start: 4, end: 8 }]);
    expect(findMatches("buy now", ["now!"])).toEqual([]);
  });

  it("does not collapse inner whitespace or treat tabs as spaces", () => {
    expect(findMatches("free  money", ["free money"])).toEqual([]);
    expect(findMatches("free\tmoney", ["free money"])).toEqual([]);
  });

  it("trims entries, including tabs and non-breaking spaces at the edges", () => {
    expect(findMatches("a scam", ["\t\u00a0scam\u00a0"])).toEqual([
      { entry: "scam", start: 2, end: 6 },
    ]);
  });

  it("keeps a zero-width space as a real character", () => {
    expect(findMatches("sc\u200bam", ["scam"])).toEqual([]);
    expect(findMatches("sc\u200bam", ["sc\u200bam"])).toEqual([
      { entry: "sc\u200bam", start: 0, end: 5 },
    ]);
  });

  it("matches Devanagari and combining marks by code units, without normalisation", () => {
    expect(findMatches("यह धोखा है", ["धोखा"])).toEqual([{ entry: "धोखा", start: 3, end: 7 }]);
    expect(findMatches("cafe\u0301", ["café"])).toEqual([]);
    expect(findMatches("cafe\u0301", ["cafe\u0301"])).toEqual([
      { entry: "cafe\u0301", start: 0, end: 5 },
    ]);
  });

  it("gives UTF-16 offsets around emoji", () => {
    expect(findMatches("😀scam", ["scam"])).toEqual([{ entry: "scam", start: 2, end: 6 }]);
  });

  it("keeps offsets aligned when a character's lower case would change its length", () => {
    const text = "İstanbul scam";
    expect(findMatches(text, ["scam"])).toEqual([{ entry: "scam", start: 9, end: 13 }]);
  });

  it("records a duplicate entry once", () => {
    expect(findMatches("scam", ["scam", "SCAM", " scam "])).toEqual([
      { entry: "scam", start: 0, end: 4 },
    ]);
  });
});
