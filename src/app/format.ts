const timestampFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function formatTimestamp(value: Date): string {
  return `${timestampFormat.format(value)} UTC`;
}

export const STATUS_LABELS = {
  received: "Received",
  classified: "Classified — no match",
  queued: "Queued for review",
  hidden_or_allowed: "Decided",
  appealed: "Appealed",
} as const;

export const SOURCE_LABELS = {
  synthetic: "Synthetic",
  client_approved: "Client-approved",
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function shortId(value: string): string {
  return UUID.test(value) ? value.slice(0, 8) : value;
}

const NAMED_ACTORS: Record<string, string> = {
  worker: "classification service",
  anonymous: "anonymous visitor",
  "owner-script": "owner script",
};

// Stored actors are `moderator:<uuid>`, `worker`, `anonymous` or `owner-script`; display only.
export function describeActor(stored: string, viewerLabel: string): string {
  if (stored === viewerLabel) return "moderator: you";
  if (stored.startsWith("moderator:")) return `moderator: ${shortId(stored.slice(10))}`;
  return NAMED_ACTORS[stored] ?? stored;
}

const RESOURCE_KINDS: Record<string, string> = {
  comment: "Comment",
  wordlist: "Word list",
  business: "Business",
  fixture: "Fixture",
};

export function describeResource(stored: string, viewerLabel: string): string {
  if (stored.startsWith("moderator:")) return describeActor(stored, viewerLabel);
  const [kind = "", ...rest] = stored.split(":");
  const value = rest.join(":");
  const name = RESOURCE_KINDS[kind];
  if (!name) return stored;
  if (value === "") return name;
  const version = /^v(\d+)$/.exec(value);
  return version ? `${name} version ${version[1]}` : `${name} ${shortId(value)}`;
}

export const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Sign-in",
  "access.denied": "Access denied",
  "seed.import": "Seed fixture loaded",
  "wordlist.save": "Word list saved",
  "classification.run": "Classification run",
  "classification.create": "Comment classified",
  "decision.create": "Decision recorded",
  "appeal.record": "Appeal recorded",
  "appeal.resolve": "Appeal resolved",
  "retention.apply": "Retention applied",
  "privacy.erase_author": "Author erased",
  "moderator.provision": "Moderator provisioned",
};

function describeDetailKey(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/\bid$/, "ID");
}

function describeDetailValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "string") return shortId(value).replaceAll("_", " ");
  return String(value);
}

export function describeDetail(detail: unknown): Array<{ key: string; value: string }> {
  if (!detail || typeof detail !== "object") return [];
  return Object.entries(detail as Record<string, unknown>).map(([key, value]) => ({
    key: describeDetailKey(key),
    value: describeDetailValue(value),
  }));
}

export type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function toSearchParams(params: PageSearchParams): Promise<URLSearchParams> {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(await params)) {
    if (typeof value === "string") result.set(key, value);
  }
  return result;
}
