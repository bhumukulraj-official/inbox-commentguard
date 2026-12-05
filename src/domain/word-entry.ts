import { z } from "zod";

// CG-04: entries are 1-100 characters after trim; duplicates compared after trim + case-fold.
export const ENTRY_MAX_CHARS = 100;
const MAX_REPORTED_ERRORS = 50;

export interface WordListLimits {
  maxEntries: number;
}

export interface EntryInput {
  value: string;
  active: boolean;
}

export interface EntryFieldError {
  field: string;
  message: string;
}

export type EntrySetResult =
  { ok: true; entries: EntryInput[] } | { ok: false; errors: EntryFieldError[] };

export function normaliseEntry(value: string): string {
  return value.trim();
}

export function entryKey(value: string): string {
  return normaliseEntry(value).toLowerCase();
}

function entrySetSchema(limits: WordListLimits) {
  const entry = z.strictObject(
    {
      value: z
        .string({ error: "Entry must be text." })
        .transform(normaliseEntry)
        .refine((value) => value.length > 0, "Entry must not be empty.")
        .refine(
          (value) => Array.from(value).length <= ENTRY_MAX_CHARS,
          `Entry must be at most ${ENTRY_MAX_CHARS} characters.`,
        )
        .refine((value) => !value.includes("\u0000"), "Entry must not contain a NUL character."),
      active: z.boolean({ error: "Choose whether the entry is active." }),
    },
    { error: "Each entry must have only a value and an active flag." },
  );
  return z
    .array(entry, { error: "Entries must be a list." })
    .max(limits.maxEntries, `The word list may hold at most ${limits.maxEntries} entries.`);
}

function duplicateErrors(entries: EntryInput[]): EntryFieldError[] {
  const seen = new Set<string>();
  const errors: EntryFieldError[] = [];
  entries.forEach(({ value }, index) => {
    const key = entryKey(value);
    if (seen.has(key)) {
      errors.push({
        field: `entries.${index}.value`,
        message: "This entry repeats an earlier one (case and surrounding spaces are ignored).",
      });
    }
    seen.add(key);
  });
  return errors;
}

export function validateEntrySet(input: unknown, limits: WordListLimits): EntrySetResult {
  const parsed = entrySetSchema(limits).safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.slice(0, MAX_REPORTED_ERRORS).map((issue) => ({
        field: ["entries", ...issue.path].join("."),
        message: issue.message,
      })),
    };
  }
  const duplicates = duplicateErrors(parsed.data);
  if (duplicates.length > 0) return { ok: false, errors: duplicates.slice(0, MAX_REPORTED_ERRORS) };
  return { ok: true, entries: parsed.data };
}
