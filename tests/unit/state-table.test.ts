import { describe, expect, it } from "vitest";
import {
  COMMENT_STATUSES,
  type CommentStatus,
  type ModerationAction,
  type ModerationState,
  applyAction,
  canTransition,
  statusAfterClassification,
} from "@/domain/comment-state";

// Expected outcomes are written from PILOT_SPEC "State and action rules" and the CG-05 table in
// SPEC-LOCK, not read from the implementation.

const STATES: Record<string, ModerationState> = {
  "received, unclassified": {
    status: "received",
    effective: null,
    latestClassification: null,
    openAppeal: false,
  },
  "classified, unflagged": {
    status: "classified",
    effective: null,
    latestClassification: "unflagged",
    openAppeal: false,
  },
  "queued, flagged": {
    status: "queued",
    effective: null,
    latestClassification: "flagged",
    openAppeal: false,
  },
  "queued, re-run unflagged": {
    status: "queued",
    effective: null,
    latestClassification: "unflagged",
    openAppeal: false,
  },
  hidden: {
    status: "hidden_or_allowed",
    effective: "hidden",
    latestClassification: "flagged",
    openAppeal: false,
  },
  allowed: {
    status: "hidden_or_allowed",
    effective: "allowed",
    latestClassification: "flagged",
    openAppeal: false,
  },
  "appealed, appeal open": {
    status: "appealed",
    effective: "hidden",
    latestClassification: "flagged",
    openAppeal: true,
  },
};

const ACTIONS: ModerationAction[] = ["hide", "allow", "unhide", "appeal", "uphold", "overturn"];

type Expected = { status: CommentStatus; effective: "hidden" | "allowed" } | "illegal";

const TABLE: Record<string, Record<ModerationAction, Expected>> = {
  "received, unclassified": {
    hide: "illegal",
    allow: "illegal",
    unhide: "illegal",
    appeal: "illegal",
    uphold: "illegal",
    overturn: "illegal",
  },
  "classified, unflagged": {
    hide: "illegal",
    allow: "illegal",
    unhide: "illegal",
    appeal: "illegal",
    uphold: "illegal",
    overturn: "illegal",
  },
  "queued, flagged": {
    hide: { status: "hidden_or_allowed", effective: "hidden" },
    allow: { status: "hidden_or_allowed", effective: "allowed" },
    unhide: "illegal",
    appeal: "illegal",
    uphold: "illegal",
    overturn: "illegal",
  },
  "queued, re-run unflagged": {
    hide: "illegal",
    allow: { status: "hidden_or_allowed", effective: "allowed" },
    unhide: "illegal",
    appeal: "illegal",
    uphold: "illegal",
    overturn: "illegal",
  },
  hidden: {
    hide: "illegal",
    allow: "illegal",
    unhide: { status: "hidden_or_allowed", effective: "allowed" },
    appeal: { status: "appealed", effective: "hidden" },
    uphold: "illegal",
    overturn: "illegal",
  },
  allowed: {
    hide: "illegal",
    allow: "illegal",
    unhide: "illegal",
    appeal: "illegal",
    uphold: "illegal",
    overturn: "illegal",
  },
  "appealed, appeal open": {
    hide: "illegal",
    allow: "illegal",
    unhide: "illegal",
    appeal: "illegal",
    uphold: { status: "hidden_or_allowed", effective: "hidden" },
    overturn: { status: "hidden_or_allowed", effective: "allowed" },
  },
};

const PAIRS = Object.keys(STATES).flatMap((name) =>
  ACTIONS.map((action) => [name, action] as const),
);

describe("state × action table (CG-X-ST1)", () => {
  it("lists all 42 state and action pairs", () => {
    expect(PAIRS).toHaveLength(Object.keys(STATES).length * ACTIONS.length);
  });

  it.each(PAIRS)("%s + %s", (name, action) => {
    const expected = TABLE[name]?.[action];
    const result = applyAction(STATES[name] as ModerationState, action);
    if (expected === "illegal") {
      expect(result, `${action} on ${name} must be rejected`).toMatchObject({ ok: false });
      if (!result.ok) expect(result.message).toMatch(/\w/);
    } else {
      expect(result, `${action} on ${name} must be accepted`).toMatchObject({
        ok: true,
        ...expected,
      });
    }
  });
});

describe("decision kinds recorded per legal action (CG-05)", () => {
  it.each([
    ["queued, flagged", "hide", "hide"],
    ["queued, flagged", "allow", "allow"],
    ["hidden", "unhide", "unhide"],
    ["hidden", "appeal", null],
    ["appealed, appeal open", "uphold", "hide"],
    ["appealed, appeal open", "overturn", "allow"],
  ] as const)("%s + %s records %s", (name, action, decision) => {
    expect(applyAction(STATES[name] as ModerationState, action)).toMatchObject({ decision });
  });
});

describe("status edges (PILOT_SPEC state rules, CG-X-ST1)", () => {
  const ALLOWED_EDGES = new Set([
    "received>classified",
    "classified>queued",
    "queued>hidden_or_allowed",
    "hidden_or_allowed>hidden_or_allowed",
    "hidden_or_allowed>appealed",
    "appealed>hidden_or_allowed",
  ]);
  const EDGES = COMMENT_STATUSES.flatMap((from) =>
    COMMENT_STATUSES.map((to) => [from, to] as const),
  );

  it.each(EDGES)("%s → %s", (from, to) => {
    expect(canTransition(from, to)).toBe(ALLOWED_EDGES.has(`${from}>${to}`));
  });
});

describe("status after a classification run (CG-F3, CG-04)", () => {
  it.each([
    ["received", false, "classified"],
    ["received", true, "queued"],
    ["classified", false, "classified"],
    ["classified", true, "queued"],
    ["queued", false, "queued"],
    ["queued", true, "queued"],
    ["hidden_or_allowed", false, "hidden_or_allowed"],
    ["hidden_or_allowed", true, "hidden_or_allowed"],
    ["appealed", false, "appealed"],
    ["appealed", true, "appealed"],
  ] as const)("%s with flagged=%s becomes %s", (current, flagged, expected) => {
    expect(statusAfterClassification(current, flagged)).toBe(expected);
  });
});
