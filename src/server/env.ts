import { z } from "zod";

const positiveInt = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().positive().max(1_000_000));

const booleanFlag = z.enum(["true", "false"]).transform((value) => value === "true");

const envSchema = z.object({
  APP_ORIGIN: z.url({ protocol: /^https?$/ }),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
  SESSION_SECRET: z.string().min(32),
  SEED_FIXTURE_PATH: z.string().min(1),
  SEED_MAX_COMMENTS: positiveInt,
  SEED_MAX_TEXT_CHARS: positiveInt,
  WORD_LIST_MAX_ENTRIES: positiveInt,
  MATCHING_MODE: z.literal("literal_case_insensitive"),
  // CG-04: automatic re-classification is out of scope, so "false" is the only legal value.
  RECLASSIFY_ON_LIST_CHANGE: z.literal("false").transform(() => false as const),
  MODERATION_REASON_REQUIRED: booleanFlag,
  AUDIT_RETENTION_DAYS: positiveInt,
  BACKUP_RETENTION_DAYS: positiveInt,
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]),
  GRIEVANCE_CONTACT: z.string().max(200).optional(),
});

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  constructor(readonly invalidNames: string[]) {
    super(`Invalid or missing environment variables: ${invalidNames.join(", ")}`);
    this.name = "EnvError";
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const names = new Set(result.error.issues.map((issue) => String(issue.path[0])));
  throw new EnvError([...names].sort());
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
