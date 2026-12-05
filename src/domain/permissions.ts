export type Role = "moderator" | "worker";

export type Action =
  | "comment.read"
  | "seed.import"
  | "wordlist.read"
  | "wordlist.edit"
  | "classification.read"
  | "classification.run"
  | "classification.create"
  | "decision.read"
  | "decision.create"
  | "appeal.record"
  | "appeal.resolve"
  | "audit.read";

// PILOT_SPEC §2: the worker reads comments and the active list and creates classifications only.
// classification.run is the moderator trigger; the service then classifies as the worker.
const PERMISSIONS: Record<Action, readonly Role[]> = {
  "comment.read": ["moderator", "worker"],
  "seed.import": ["moderator"],
  "wordlist.read": ["moderator", "worker"],
  "wordlist.edit": ["moderator"],
  "classification.read": ["moderator", "worker"],
  "classification.run": ["moderator"],
  "classification.create": ["worker"],
  "decision.read": ["moderator", "worker"],
  "decision.create": ["moderator"],
  "appeal.record": ["moderator"],
  "appeal.resolve": ["moderator"],
  "audit.read": ["moderator"],
};

export const ACTIONS = Object.keys(PERMISSIONS) as Action[];

export function isAllowed(role: Role, action: Action): boolean {
  return PERMISSIONS[action].includes(role);
}
