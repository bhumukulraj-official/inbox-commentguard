import { describe, expect, it } from "vitest";
import { findMatches, foldForMatch, highlightSegments } from "@/domain/matcher";

// Expected positions below are counted by hand from the docs' rule (GAP-03): zero-based UTF-16
// offsets into the stored text, end exclusive.

describe("findMatches (CG-X-MT1)", () => {
  it("matches upper, lower and mixed case (CG-F3-P)", () => {
    expect(findMatches("SCAM alert", ["scam"])).toEqual([{ entry: "scam", start: 0, end: 4 }]);
    expect(findMatches("a Scam here", ["SCAM"])).toEqual([{ entry: "SCAM", start: 2, end: 6 }]);
    expect(findMatches("sCaM", ["ScAm"])).toEqual([{ entry: "ScAm", start: 0, end: 4 }]);
  });

  it("trims the entry before matching and reports the trimmed entry (CG-F3-P)", () => {
    expect(findMatches("is this spam?", ["  spam  "])).toEqual([
      { entry: "spam", start: 8, end: 12 },
    ]);
  });

  it("matches a substring inside a larger word (scam in scammers)", () => {
    expect(findMatches("These scammers keep posting", ["scam"])).toEqual([
      { entry: "scam", start: 6, end: 10 },
    ]);
  });

  it("does not match a longer entry against a shorter word (scammer vs scam)", () => {
    expect(findMatches("what a scam", ["scammer"])).toEqual([]);
  });

  it("matches regex metacharacters literally (CG-F3-F)", () => {
    expect(findMatches("aXXb and a.*b", ["a.*b"])).toEqual([{ entry: "a.*b", start: 9, end: 13 }]);
    expect(findMatches("price (50%) [now]", ["(50%)", "[now]"])).toEqual([
      { entry: "(50%)", start: 6, end: 11 },
      { entry: "[now]", start: 12, end: 17 },
    ]);
  });

  it("does not match stems or synonyms (CG-F3-F)", () => {
    expect(findMatches("I bought it", ["buy"])).toEqual([]);
    expect(findMatches("this is a fraud", ["scam"])).toEqual([]);
  });

  it("matches next to punctuation", () => {
    expect(findMatches("spam? spam! (spam)", ["spam"])).toEqual([
      { entry: "spam", start: 0, end: 4 },
      { entry: "spam", start: 6, end: 10 },
      { entry: "spam", start: 13, end: 17 },
    ]);
  });

  it("treats internal whitespace literally", () => {
    expect(findMatches("free   followers", ["free followers"])).toEqual([]);
    expect(findMatches("get free followers", ["free followers"])).toEqual([
      { entry: "free followers", start: 4, end: 18 },
    ]);
  });

  it("records one match per occurrence when the same entry appears twice in the list", () => {
    expect(findMatches("spam", ["spam", " SPAM "])).toEqual([{ entry: "spam", start: 0, end: 4 }]);
  });

  it("returns nothing for an empty list or blank entries", () => {
    expect(findMatches("anything at all", [])).toEqual([]);
    expect(findMatches("anything at all", ["", "   "])).toEqual([]);
  });

  it("returns nothing for empty text", () => {
    expect(findMatches("", ["scam"])).toEqual([]);
  });

  it("matches Devanagari text under the same rule", () => {
    expect(findMatches("यह उत्पाद धोखा है", ["धोखा"])).toEqual([
      { entry: "धोखा", start: 10, end: 14 },
    ]);
  });

  it("does not translate (CG-F3-F)", () => {
    expect(findMatches("यह उत्पाद धोखा है", ["fraud", "scam"])).toEqual([]);
  });

  it("keeps İ unchanged so later positions do not shift", () => {
    expect(findMatches("İ scam", ["scam"])).toEqual([{ entry: "scam", start: 2, end: 6 }]);
    expect(findMatches("İİİ SCAM", ["scam"])).toEqual([{ entry: "scam", start: 4, end: 8 }]);
  });

  it("records overlapping entries and overlapping occurrences", () => {
    expect(findMatches("free followers", ["free", "free followers", "e f"])).toEqual([
      { entry: "free", start: 0, end: 4 },
      { entry: "free followers", start: 0, end: 14 },
      { entry: "e f", start: 3, end: 6 },
    ]);
    expect(findMatches("aaa", ["aa"])).toEqual([
      { entry: "aa", start: 0, end: 2 },
      { entry: "aa", start: 1, end: 3 },
    ]);
  });

  it("uses UTF-16 offsets for text with emoji", () => {
    expect(findMatches("😀 scam", ["scam"])).toEqual([{ entry: "scam", start: 3, end: 7 }]);
  });

  it("is deterministic regardless of entry order", () => {
    const text = "spam scam spam";
    expect(findMatches(text, ["spam", "scam"])).toEqual(findMatches(text, ["scam", "spam"]));
  });
});

describe("foldForMatch", () => {
  it("never changes the string length", () => {
    for (const text of ["İstanbul", "ǅ ß ﬁ", "ΣΑΣ", "😀AB", "धोखा"]) {
      expect(foldForMatch(text)).toHaveLength(text.length);
    }
  });
});

describe("highlightSegments", () => {
  it("splits text into marked and plain segments from offsets", () => {
    expect(highlightSegments("a scam here", [{ entry: "scam", start: 2, end: 6 }])).toEqual([
      { text: "a ", marked: false },
      { text: "scam", marked: true },
      { text: " here", marked: false },
    ]);
  });

  it("merges overlapping ranges", () => {
    expect(
      highlightSegments("free followers!", [
        { entry: "free", start: 0, end: 4 },
        { entry: "free followers", start: 0, end: 14 },
      ]),
    ).toEqual([
      { text: "free followers", marked: true },
      { text: "!", marked: false },
    ]);
  });

  it("returns plain text when there are no matches and ignores out-of-range offsets", () => {
    expect(highlightSegments("plain", [])).toEqual([{ text: "plain", marked: false }]);
    expect(highlightSegments("abc", [{ entry: "x", start: 2, end: 99 }])).toEqual([
      { text: "ab", marked: false },
      { text: "c", marked: true },
    ]);
  });
});
