import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { HighlightedText } from "@/app/highlighted-text";
import { ValidationError } from "@/server/errors";
import { decodeFixtureText, fixtureByteLimit, jsonNestingDepth } from "@/server/seed-source";

describe("fixture byte limit (CG-F1-F)", () => {
  it("derives the cap from the comment and text limits", () => {
    const small = fixtureByteLimit({ maxComments: 1, maxTextChars: 10 });
    const large = fixtureByteLimit({ maxComments: 500, maxTextChars: 2000 });
    expect(small).toBeLessThan(large);
    expect(large).toBeGreaterThanOrEqual(500 * 2000 * 4);
    expect(large).toBeLessThan(10 * 1024 * 1024);
  });
});

describe("decodeFixtureText (CG-F1-F)", () => {
  it("decodes valid UTF-8 including Devanagari and strips a byte-order mark", () => {
    const bytes = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('{"a":"धोखा"}')]);
    expect(decodeFixtureText(bytes)).toBe('{"a":"धोखा"}');
  });

  function detailOf(bytes: Buffer): string {
    try {
      decodeFixtureText(bytes);
    } catch (error) {
      if (error instanceof ValidationError) return error.details?.[0]?.message ?? "";
    }
    return "accepted";
  }

  it("rejects invalid UTF-8", () => {
    expect(detailOf(Buffer.from([0x7b, 0xff, 0xfe, 0x7d]))).toMatch(/UTF-8/);
  });

  it("rejects UTF-16 encoded files", () => {
    expect(detailOf(Buffer.from('{"a":1}', "utf16le"))).toMatch(/UTF-8/);
    expect(
      detailOf(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("{}", "utf16le")])),
    ).toMatch(/UTF-8/);
  });
});

describe("jsonNestingDepth", () => {
  it("counts object and array depth outside strings", () => {
    expect(jsonNestingDepth('{"comments":[{"text":"[[[{{{"}]}')).toBe(3);
    expect(jsonNestingDepth('"just a string"')).toBe(0);
    expect(jsonNestingDepth('{"a":"\\"[[["}')).toBe(1);
  });

  it("measures a deeply nested document without recursion", () => {
    const deep = "[".repeat(100_000) + "]".repeat(100_000);
    expect(jsonNestingDepth(deep)).toBe(100_000);
  });
});

describe("hostile comment text renders as text (CG-F1-F)", () => {
  it("escapes markup and script and keeps a bidi override inside the comment", () => {
    const hostile = '<img src=x onerror=alert(1)><script>alert("x")</script>\u202Eevil';
    const html = renderToStaticMarkup(
      createElement(HighlightedText, { text: hostile, matches: [] }),
    );
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toMatch(/^<bdi>/);
  });
});
