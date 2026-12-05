import { z } from "zod";

// CG-03: fixture bounds and source labels.
export const SEED_ID_MAX = 64;
export const AUTHOR_LABEL_MAX = 100;
export const POST_REF_MAX = 200;
export const FIXTURE_ID_MAX = 100;
const MAX_REPORTED_ERRORS = 50;

export const SEED_SOURCE_LABELS = {
  synthetic: "synthetic",
  "client-approved": "client_approved",
} as const;

export type SeedSource = (typeof SEED_SOURCE_LABELS)[keyof typeof SEED_SOURCE_LABELS];

export interface SeedLimits {
  maxComments: number;
  maxTextChars: number;
}

export interface SeedComment {
  seedCommentId: string;
  authorLabel: string;
  text: string;
  postedAt: Date;
  postRef: string | null;
}

export interface SeedFixture {
  source: SeedSource;
  fixtureId: string | null;
  comments: SeedComment[];
}

export interface SeedFieldError {
  field: string;
  message: string;
}

export type SeedParseResult =
  { ok: true; fixture: SeedFixture } | { ok: false; errors: SeedFieldError[] };

function characterCount(value: string): number {
  return Array.from(value).length;
}

function boundedText(label: string, max: number) {
  return z
    .string({ error: `${label} must be text.` })
    .refine((value) => value.trim().length > 0, `${label} must not be blank.`)
    .refine((value) => characterCount(value) <= max, `${label} must be at most ${max} characters.`)
    .refine((value) => !value.includes("\u0000"), `${label} must not contain a NUL character.`);
}

function fixtureSchema(limits: SeedLimits) {
  const comment = z.strictObject(
    {
      seedCommentId: z
        .string({ error: "Seed comment ID must be text." })
        .regex(
          new RegExp(`^[A-Za-z0-9._:-]{1,${SEED_ID_MAX}}$`),
          `Seed comment ID must be 1-${SEED_ID_MAX} letters, digits, dots, colons, dashes or underscores.`,
        ),
      authorLabel: boundedText("Author label", AUTHOR_LABEL_MAX),
      text: boundedText("Text", limits.maxTextChars),
      postedAt: z.iso.datetime({
        offset: true,
        error: "Timestamp must be ISO 8601 with a time zone, for example 2026-11-01T09:00:00Z.",
      }),
      postRef: boundedText("Post reference", POST_REF_MAX).optional(),
    },
    { error: "Each comment must be an object with only the listed fields." },
  );

  return z.strictObject(
    {
      source: z.enum(["synthetic", "client-approved"], {
        error:
          'Source must be "synthetic" or "client-approved". Live platform data is not accepted.',
      }),
      fixtureId: z
        .string()
        .regex(
          new RegExp(`^[A-Za-z0-9._-]{1,${FIXTURE_ID_MAX}}$`),
          "Fixture ID has invalid characters.",
        )
        .optional(),
      comments: z
        .array(comment, { error: "Comments must be a list." })
        .min(1, "The fixture has no comments.")
        .max(limits.maxComments, `The fixture may hold at most ${limits.maxComments} comments.`),
    },
    { error: "The fixture must be an object with source and comments." },
  );
}

function duplicateIdErrors(comments: Array<{ seedCommentId: string }>): SeedFieldError[] {
  const seen = new Set<string>();
  const errors: SeedFieldError[] = [];
  comments.forEach(({ seedCommentId }, index) => {
    if (seen.has(seedCommentId)) {
      errors.push({
        field: `comments.${index}.seedCommentId`,
        message: `Seed comment ID ${seedCommentId} appears more than once.`,
      });
    }
    seen.add(seedCommentId);
  });
  return errors;
}

export function parseSeedFixture(input: unknown, limits: SeedLimits): SeedParseResult {
  const parsed = fixtureSchema(limits).safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.slice(0, MAX_REPORTED_ERRORS).map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join(".") : "fixture",
      message: issue.message,
    }));
    return { ok: false, errors };
  }

  const duplicates = duplicateIdErrors(parsed.data.comments);
  if (duplicates.length > 0) return { ok: false, errors: duplicates.slice(0, MAX_REPORTED_ERRORS) };

  return {
    ok: true,
    fixture: {
      source: SEED_SOURCE_LABELS[parsed.data.source],
      fixtureId: parsed.data.fixtureId ?? null,
      comments: parsed.data.comments.map((comment) => ({
        seedCommentId: comment.seedCommentId,
        authorLabel: comment.authorLabel,
        text: comment.text,
        postedAt: new Date(comment.postedAt),
        postRef: comment.postRef ?? null,
      })),
    },
  };
}
