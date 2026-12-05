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
  queued: [],
  hidden_or_allowed: [],
  appealed: [],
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
