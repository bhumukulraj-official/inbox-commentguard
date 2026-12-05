import { describe, expect, it } from "vitest";
import { canTransition, statusAfterClassification } from "@/domain/comment-state";

describe("classification transitions (CG-X-ST1)", () => {
  it("moves received to classified when nothing matched", () => {
    expect(statusAfterClassification("received", false)).toBe("classified");
  });

  it("moves a flagged received comment through classified to queued", () => {
    expect(statusAfterClassification("received", true)).toBe("queued");
  });

  it("queues a classified comment that a re-run flags", () => {
    expect(statusAfterClassification("classified", true)).toBe("queued");
    expect(statusAfterClassification("classified", false)).toBe("classified");
  });

  it("keeps queued and decided comments unchanged after a re-run (CG-04)", () => {
    for (const flagged of [true, false]) {
      expect(statusAfterClassification("queued", flagged)).toBe("queued");
      expect(statusAfterClassification("hidden_or_allowed", flagged)).toBe("hidden_or_allowed");
      expect(statusAfterClassification("appealed", flagged)).toBe("appealed");
    }
  });

  it("allows received → classified and classified → queued", () => {
    expect(canTransition("received", "classified")).toBe(true);
    expect(canTransition("classified", "queued")).toBe(true);
  });

  it.each([
    ["received", "queued"],
    ["received", "hidden_or_allowed"],
    ["classified", "received"],
    ["queued", "classified"],
    ["queued", "received"],
    ["hidden_or_allowed", "classified"],
    ["appealed", "received"],
    ["received", "received"],
  ] as const)("rejects %s → %s", (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});
