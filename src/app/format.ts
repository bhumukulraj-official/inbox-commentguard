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

export type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function toSearchParams(params: PageSearchParams): Promise<URLSearchParams> {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(await params)) {
    if (typeof value === "string") result.set(key, value);
  }
  return result;
}
