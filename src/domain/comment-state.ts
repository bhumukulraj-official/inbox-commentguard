// PILOT_SPEC "State and action rules": received → classified → queued → hidden_or_allowed → appealed.
export const COMMENT_STATUSES = [
  "received",
  "classified",
  "queued",
  "hidden_or_allowed",
  "appealed",
] as const;

export type CommentStatus = (typeof COMMENT_STATUSES)[number];

const TRANSITIONS: Record<CommentStatus, readonly CommentStatus[]> = {
  received: ["classified"],
  classified: ["queued"],
  queued: ["hidden_or_allowed"],
  hidden_or_allowed: ["hidden_or_allowed", "appealed"],
  appealed: ["hidden_or_allowed"],
};

export function canTransition(from: CommentStatus, to: CommentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

// CG-04: a re-run never moves a queued or decided comment; its new classification is only recorded.
export function statusAfterClassification(current: CommentStatus, flagged: boolean): CommentStatus {
  let status = current;
  if (canTransition(status, "classified")) status = "classified";
  if (flagged && canTransition(status, "queued")) status = "queued";
  return status;
}

export type PreviewState = "hidden" | "allowed";
export type DecisionKind = "hide" | "allow" | "unhide";
export type ModerationAction = DecisionKind | "appeal" | "uphold" | "overturn";

export interface ModerationState {
  status: CommentStatus;
  // Derived from the latest decision; null before any decision.
  effective: PreviewState | null;
  latestClassification: "flagged" | "unflagged" | null;
  openAppeal: boolean;
}

export type ActionResult =
  | { ok: true; status: CommentStatus; effective: PreviewState; decision: DecisionKind | null }
  | { ok: false; message: string };

interface Rule {
  from: CommentStatus;
  effective: PreviewState | null;
  to: CommentStatus;
  result: PreviewState;
  decision: DecisionKind | null;
  appeal: "none" | "open";
  needsFlag: boolean;
  label: string;
}

// CG-05 transition table. Every action not listed here is illegal.
const RULES: Record<ModerationAction, Rule> = {
  hide: {
    from: "queued",
    effective: null,
    to: "hidden_or_allowed",
    result: "hidden",
    decision: "hide",
    appeal: "none",
    needsFlag: true,
    label: "Only a flagged comment waiting for review can be hidden.",
  },
  allow: {
    from: "queued",
    effective: null,
    to: "hidden_or_allowed",
    result: "allowed",
    decision: "allow",
    appeal: "none",
    needsFlag: false,
    label: "Only a comment waiting for review can be allowed. Resolve an appeal with overturn.",
  },
  unhide: {
    from: "hidden_or_allowed",
    effective: "hidden",
    to: "hidden_or_allowed",
    result: "allowed",
    decision: "unhide",
    appeal: "none",
    needsFlag: false,
    label: "Only a hidden comment can be unhidden.",
  },
  appeal: {
    from: "hidden_or_allowed",
    effective: "hidden",
    to: "appealed",
    result: "hidden",
    decision: null,
    appeal: "none",
    needsFlag: false,
    label: "Only a hidden comment without an open appeal can be appealed.",
  },
  uphold: {
    from: "appealed",
    effective: "hidden",
    to: "hidden_or_allowed",
    result: "hidden",
    decision: "hide",
    appeal: "open",
    needsFlag: false,
    label: "Only an open appeal can be upheld.",
  },
  overturn: {
    from: "appealed",
    effective: "hidden",
    to: "hidden_or_allowed",
    result: "allowed",
    decision: "allow",
    appeal: "open",
    needsFlag: false,
    label: "Only an open appeal can be overturned.",
  },
};

export function applyAction(state: ModerationState, action: ModerationAction): ActionResult {
  const rule = RULES[action];
  const legal =
    state.latestClassification !== null &&
    state.status === rule.from &&
    state.effective === rule.effective &&
    state.openAppeal === (rule.appeal === "open") &&
    (!rule.needsFlag || state.latestClassification === "flagged") &&
    canTransition(state.status, rule.to);
  if (!legal) return { ok: false, message: rule.label };
  return { ok: true, status: rule.to, effective: rule.result, decision: rule.decision };
}

export const REASON_MAX_CHARS = 500;
const REASON_REQUIRED_FOR: readonly ModerationAction[] = ["hide", "appeal", "uphold", "overturn"];

export type ReasonResult = { ok: true; reason: string | null } | { ok: false; message: string };

// CG-05: reason required for hide, appeal and appeal resolution when MODERATION_REASON_REQUIRED.
export function validateReason(
  action: ModerationAction,
  raw: unknown,
  required: boolean,
): ReasonResult {
  if (raw !== undefined && raw !== null && typeof raw !== "string") {
    return { ok: false, message: "Reason must be text." };
  }
  const reason = (raw ?? "").trim();
  if (reason.length === 0) {
    return required && REASON_REQUIRED_FOR.includes(action)
      ? { ok: false, message: "Give a reason for this action." }
      : { ok: true, reason: null };
  }
  if (Array.from(reason).length > REASON_MAX_CHARS) {
    return { ok: false, message: `Reason must be at most ${REASON_MAX_CHARS} characters.` };
  }
  if (reason.includes("\u0000"))
    return { ok: false, message: "Reason must not contain a NUL character." };
  return { ok: true, reason };
}
