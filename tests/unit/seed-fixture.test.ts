import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSeedFixture } from "@/domain/seed-fixture";

const limits = { maxComments: 500, maxTextChars: 2000 };

function comment(overrides: Record<string, unknown> = {}) {
  return {
    seedCommentId: "c-001",
    authorLabel: "Synthetic User 01",
    text: "A synthetic comment",
    postedAt: "2026-11-01T09:00:00Z",
    postRef: "post-01",
    ...overrides,
  };
}

function fixture(overrides: Record<string, unknown> = {}) {
  return { source: "synthetic", fixtureId: "synthetic-test", comments: [comment()], ...overrides };
}

function errorsOf(input: unknown, custom = limits) {
  const result = parseSeedFixture(input, custom);
  if (result.ok) throw new Error("expected the fixture to be rejected");
  return result.errors;
}

describe("parseSeedFixture", () => {
  it("accepts the repository synthetic fixture (CG-F1-P, CG-X-SC2)", () => {
    const raw: unknown = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8"));
    const result = parseSeedFixture(raw, limits);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fixture.source).toBe("synthetic");
    expect(result.fixture.comments).toHaveLength(12);
    expect(result.fixture.comments[0]?.postedAt).toBeInstanceOf(Date);
  });

  it("maps the client-approved label to its stored value", () => {
    const result = parseSeedFixture(fixture({ source: "client-approved" }), limits);
    expect(result.ok && result.fixture.source).toBe("client_approved");
  });

  it("treats a missing post reference as null", () => {
    const result = parseSeedFixture(
      fixture({ comments: [comment({ postRef: undefined })] }),
      limits,
    );
    expect(result.ok && result.fixture.comments[0]?.postRef).toBeNull();
  });

  it("rejects a shape that is not a fixture object (CG-F1-F)", () => {
    expect(errorsOf(null)).toEqual([{ field: "fixture", message: expect.any(String) }]);
    expect(errorsOf([comment()])[0]?.field).toBe("fixture");
    expect(errorsOf({ source: "synthetic" }).map((error) => error.field)).toContain("comments");
  });

  it("rejects unknown fields so only listed data is stored (CG-F1-F)", () => {
    const errors = errorsOf(fixture({ comments: [comment({ email: "x@example.test" })] }));
    expect(errors.map((error) => error.field)).toContain("comments.0");
    expect(errorsOf(fixture({ pageToken: "abc" })).map((error) => error.field)).toContain(
      "fixture",
    );
  });

  it("rejects over-long text against the configured limit (CG-F1-F)", () => {
    const errors = errorsOf(fixture({ comments: [comment({ text: "a".repeat(21) })] }), {
      maxComments: 500,
      maxTextChars: 20,
    });
    expect(errors).toEqual([{ field: "comments.0.text", message: expect.stringContaining("20") }]);
  });

  it("counts characters, not UTF-16 units, for the text limit", () => {
    const emoji = "😀".repeat(20);
    const result = parseSeedFixture(fixture({ comments: [comment({ text: emoji })] }), {
      maxComments: 500,
      maxTextChars: 20,
    });
    expect(result.ok).toBe(true);
  });

  it("rejects blank text, labels and IDs and over-long labels, IDs and post references (CG-F1-F)", () => {
    const errors = errorsOf(
      fixture({
        comments: [
          comment({
            seedCommentId: "x".repeat(65),
            authorLabel: "   ",
            text: "  ",
            postRef: "p".repeat(201),
          }),
        ],
      }),
    );
    expect(errors.map((error) => error.field).sort()).toEqual([
      "comments.0.authorLabel",
      "comments.0.postRef",
      "comments.0.seedCommentId",
      "comments.0.text",
    ]);
  });

  it("rejects seed IDs with characters outside the allowed set", () => {
    const errors = errorsOf(fixture({ comments: [comment({ seedCommentId: "../c 1" })] }));
    expect(errors[0]?.field).toBe("comments.0.seedCommentId");
  });

  it("rejects a NUL character, which PostgreSQL cannot store", () => {
    const errors = errorsOf(fixture({ comments: [comment({ text: "bad\u0000text" })] }));
    expect(errors[0]?.field).toBe("comments.0.text");
  });

  it("rejects duplicate seed IDs inside the fixture (CG-F1-F)", () => {
    const errors = errorsOf(
      fixture({ comments: [comment(), comment({ text: "different synthetic text" })] }),
    );
    expect(errors).toEqual([
      { field: "comments.1.seedCommentId", message: expect.stringContaining("c-001") },
    ]);
  });

  it("rejects a wrong or live source label (CG-F1-F, CG-X-SC2)", () => {
    for (const source of ["meta", "live", "facebook", "", undefined]) {
      expect(errorsOf(fixture({ source })).map((error) => error.field)).toContain("source");
    }
  });

  it("rejects more comments than the configured limit and an empty fixture (CG-F1-F)", () => {
    const three = [
      comment({ seedCommentId: "a" }),
      comment({ seedCommentId: "b" }),
      comment({ seedCommentId: "c" }),
    ];
    expect(errorsOf(fixture({ comments: three }), { maxComments: 2, maxTextChars: 2000 })).toEqual([
      { field: "comments", message: expect.stringContaining("2") },
    ]);
    expect(errorsOf(fixture({ comments: [] }))[0]?.field).toBe("comments");
  });

  it("rejects timestamps that are not ISO 8601 with a time zone", () => {
    for (const postedAt of ["yesterday", "2026-11-01 09:00", "2026-11-01T09:00:00", 1730451600]) {
      expect(errorsOf(fixture({ comments: [comment({ postedAt })] }))[0]?.field).toBe(
        "comments.0.postedAt",
      );
    }
  });

  it("never echoes comment text or author labels in error messages", () => {
    const errors = errorsOf(
      fixture({
        comments: [
          comment({
            text: "synthetic-private-text".repeat(200),
            authorLabel: "Synthetic-Private-Name".repeat(10),
          }),
        ],
      }),
    );
    const serialised = JSON.stringify(errors);
    expect(serialised).not.toContain("synthetic-private-text");
    expect(serialised).not.toContain("Synthetic-Private-Name");
  });

  it("caps the number of reported errors", () => {
    const many = Array.from({ length: 300 }, (_, index) =>
      comment({ seedCommentId: `c-${index}`, text: " " }),
    );
    expect(
      errorsOf(fixture({ comments: many }), { maxComments: 500, maxTextChars: 2000 }).length,
    ).toBeLessThanOrEqual(50);
  });
});
