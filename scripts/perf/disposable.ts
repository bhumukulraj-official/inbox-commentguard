// Performance scripts truncate and fill tables, so they only run against a throwaway database.
export const PERF_DATABASE_PREFIX = "cg_perf";

// Synthetic account created by generate-data.ts; not a real credential.
export const PERF_EMAIL = "perf-moderator@example.test";
export const PERF_PASSWORD = "synthetic-perf-password-123";

export function disposableDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is required");
  const name = new URL(raw).pathname.replace(/^\//, "");
  if (!name.startsWith(PERF_DATABASE_PREFIX)) {
    throw new Error(
      `Refusing to run: the database name must start with "${PERF_DATABASE_PREFIX}" (a disposable perf database)`,
    );
  }
  return raw;
}
