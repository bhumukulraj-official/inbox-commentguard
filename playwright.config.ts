import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const adminUrl = process.env.TEST_DATABASE_ADMIN_URL ?? "";

function e2eDatabaseUrl(): string {
  if (!adminUrl) return "";
  const url = new URL(adminUrl);
  url.pathname = "/cg_e2e";
  return url.toString();
}

export const e2eEnv: Record<string, string> = {
  APP_ORIGIN: `http://localhost:${port}`,
  DATABASE_URL: e2eDatabaseUrl(),
  SESSION_SECRET: "e2e-session-secret-not-real-0123456789abcdef",
  SEED_FIXTURE_PATH: "fixtures/seed-comments.synthetic.json",
  SEED_MAX_COMMENTS: "500",
  SEED_MAX_TEXT_CHARS: "2000",
  WORD_LIST_MAX_ENTRIES: "200",
  MATCHING_MODE: "literal_case_insensitive",
  RECLASSIFY_ON_LIST_CHANGE: "false",
  MODERATION_REASON_REQUIRED: "true",
  AUDIT_RETENTION_DAYS: "365",
  BACKUP_RETENTION_DAYS: "7",
  LOG_LEVEL: "warn",
  GRIEVANCE_CONTACT: "grievance@example.test",
};

// A second server on the same database whose fixture is invalid (CG-F1-F visible half).
export const INVALID_FIXTURE_ORIGIN = "http://localhost:3101";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `npx next start -p ${port}`,
      url: `http://localhost:${port}/`,
      reuseExistingServer: false,
      env: e2eEnv,
      timeout: 120_000,
    },
    {
      command: "npx next start -p 3101",
      url: `${INVALID_FIXTURE_ORIGIN}/`,
      reuseExistingServer: false,
      env: {
        ...e2eEnv,
        APP_ORIGIN: INVALID_FIXTURE_ORIGIN,
        SEED_FIXTURE_PATH: "fixtures/e2e-invalid.synthetic.json",
      },
      timeout: 120_000,
    },
  ],
});
