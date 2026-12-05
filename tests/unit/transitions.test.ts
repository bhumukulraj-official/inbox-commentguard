import { describe, expect, it } from "vitest";
import {
  type ModerationAction,
  type ModerationState,
  applyAction,
  canTransition,
  validateReason,
} from "@/domain/comment-state";

function state(overrides: Partial<ModerationState> = {}): ModerationState {
  return {
    status: "queued",
    effective: null,
    latestClassification: "flagged",
    openAppeal: false,
    ...overrides,
  };
}

const hidden = state({ status: "hidden_or_allowed", effective: "hidden" });
const allowed = state({ status: "hidden_or_allowed", effective: "allowed" });
const appealed = state({ status: "appealed", effective: "hidden", openAppeal: true });

describe("applyAction legal transitions (CG-X-ST1, CG-F4-P)", () => {
  it.each([
    ["hide", state(), "hidden_or_allowed", "hidden", "hide"],
    ["allow", state(), "hidden_or_allowed", "allowed", "allow"],
    ["unhide", hidden, "hidden_or_allowed", "allowed", "unhide"],
    ["appeal", hidden, "appealed", "hidden", null],
    ["uphold", appealed, "hidden_or_allowed", "hidden", "hide"],
    ["overturn", appealed, "hidden_or_allowed", "allowed", "allow"],
  ] as const)("%s", (action, from, status, effective, decision) => {
    expect(applyAction(from, action)).toEqual({ ok: true, status, effective, decision });
  });

  it("allows a queued comment whose latest re-run found no match (CG-04)", () => {
    expect(applyAction(state({ latestClassification: "unflagged" }), "allow")).toMatchObject({
      ok: true,
      effective: "allowed",
    });
  });
});

describe("applyAction illegal transitions (CG-X-ST1, CG-F4-F)", () => {
  const illegal: Array<[string, ModerationState, ModerationAction]> = [
    ["hide on received", state({ status: "received", latestClassification: null }), "hide"],
    [
      "hide on classified (unflagged never enters the queue)",
      state({ status: "classified", latestClassification: "unflagged" }),
      "hide",
    ],
    ["hide on appealed", appealed, "hide"],
    ["hide on an already hidden comment", hidden, "hide"],
    ["hide on an allowed comment", allowed, "hide"],
    [
      "hide when the latest classification is unflagged",
      state({ latestClassification: "unflagged" }),
      "hide",
    ],
    ["allow on received", state({ status: "received", latestClassification: null }), "allow"],
    [
      "allow on classified",
      state({ status: "classified", latestClassification: "unflagged" }),
      "allow",
    ],
    ["allow on an allowed comment", allowed, "allow"],
    ["allow on appealed (use overturn)", appealed, "allow"],
    ["unhide on allowed", allowed, "unhide"],
    ["unhide on queued", state(), "unhide"],
    ["unhide on appealed", appealed, "unhide"],
    ["appeal on queued", state(), "appeal"],
    ["appeal on allowed", allowed, "appeal"],
    ["appeal on appealed", appealed, "appeal"],
    ["appeal while an appeal is open", { ...hidden, openAppeal: true }, "appeal"],
    ["uphold without an appeal", hidden, "uphold"],
    ["overturn without an appeal", hidden, "overturn"],
    ["uphold on appealed with no open appeal", { ...appealed, openAppeal: false }, "uphold"],
    [
      "decision on a comment with no classification",
      state({ latestClassification: null }),
      "allow",
    ],
    ["hide on a comment with no classification", state({ latestClassification: null }), "hide"],
  ];

  it.each(illegal)("rejects %s", (_name, from, action) => {
    const result = applyAction(from, action);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message.length).toBeGreaterThan(0);
  });
});

describe("canTransition after decisions", () => {
  it("allows the decision edges and nothing backwards", () => {
    expect(canTransition("queued", "hidden_or_allowed")).toBe(true);
    expect(canTransition("hidden_or_allowed", "appealed")).toBe(true);
    expect(canTransition("appealed", "hidden_or_allowed")).toBe(true);
    expect(canTransition("hidden_or_allowed", "queued")).toBe(false);
    expect(canTransition("appealed", "queued")).toBe(false);
  });
});

describe("validateReason (CG-05)", () => {
  it.each(["hide", "appeal", "uphold", "overturn"] as const)(
    "requires a reason for %s",
    (action) => {
      expect(validateReason(action, "", true)).toMatchObject({ ok: false });
      expect(validateReason(action, "   ", true)).toMatchObject({ ok: false });
      expect(validateReason(action, undefined, true)).toMatchObject({ ok: false });
      expect(validateReason(action, " spam link ", true)).toEqual({
        ok: true,
        reason: "spam link",
      });
    },
  );

  it.each(["allow", "unhide"] as const)("keeps the reason optional for %s", (action) => {
    expect(validateReason(action, undefined, true)).toEqual({ ok: true, reason: null });
    expect(validateReason(action, "  ", true)).toEqual({ ok: true, reason: null });
  });

  it("makes every reason optional when the flag is off", () => {
    expect(validateReason("hide", undefined, false)).toEqual({ ok: true, reason: null });
  });

  it("rejects over-long, non-text and NUL reasons", () => {
    expect(validateReason("hide", "x".repeat(501), true)).toMatchObject({ ok: false });
    expect(validateReason("hide", 5, true)).toMatchObject({ ok: false });
    expect(validateReason("hide", "a\u0000b", true)).toMatchObject({ ok: false });
    expect(validateReason("hide", "x".repeat(500), true)).toMatchObject({ ok: true });
  });
});
