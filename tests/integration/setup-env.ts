import { inject } from "vitest";

const testEnv: Record<string, string> = {
  APP_ORIGIN: "http://localhost:3000",
  DATABASE_URL: inject("databaseUrl"),
  SESSION_SECRET: "integration-test-session-secret-not-real-0123456789",
  SEED_FIXTURE_PATH: "fixtures/seed-comments.synthetic.json",
  SEED_MAX_COMMENTS: "500",
  SEED_MAX_TEXT_CHARS: "2000",
  WORD_LIST_MAX_ENTRIES: "200",
  MATCHING_MODE: "literal_case_insensitive",
  RECLASSIFY_ON_LIST_CHANGE: "false",
  MODERATION_REASON_REQUIRED: "true",
  AUDIT_RETENTION_DAYS: "365",
  BACKUP_RETENTION_DAYS: "7",
  LOG_LEVEL: "error",
  GRIEVANCE_CONTACT: "grievance@example.test",
};

Object.assign(process.env, testEnv);
