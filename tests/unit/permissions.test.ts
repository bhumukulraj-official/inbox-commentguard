import { describe, expect, it } from "vitest";
import { ACTIONS, type Action, isAllowed } from "@/domain/permissions";

// Expectations come from PILOT_SPEC §2 "Roles and permissions" and ARCHITECTURE "Conceptual data model".
const EXPECTED: Record<Action, { moderator: boolean; worker: boolean }> = {
  "comment.read": { moderator: true, worker: true },
  "seed.import": { moderator: true, worker: false },
  "wordlist.read": { moderator: true, worker: true },
  "wordlist.edit": { moderator: true, worker: false },
  "classification.read": { moderator: true, worker: true },
  "classification.run": { moderator: true, worker: false },
  "classification.create": { moderator: false, worker: true },
  "decision.read": { moderator: true, worker: true },
  "decision.create": { moderator: true, worker: false },
  "appeal.record": { moderator: true, worker: false },
  "appeal.resolve": { moderator: true, worker: false },
  "audit.read": { moderator: true, worker: false },
};

describe("permission table", () => {
  it("covers exactly the documented actions", () => {
    expect([...ACTIONS].sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))("%s matches the role matrix", (action, expected) => {
    expect(isAllowed("moderator", action as Action)).toBe(expected.moderator);
    expect(isAllowed("worker", action as Action)).toBe(expected.worker);
  });

  it.each([
    "seed.import",
    "wordlist.edit",
    "decision.create",
    "appeal.record",
    "appeal.resolve",
  ] as const)("denies worker %s (CG-F1-F, CG-F2-F, CG-F4-F)", (action) => {
    expect(isAllowed("worker", action)).toBe(false);
  });
});
