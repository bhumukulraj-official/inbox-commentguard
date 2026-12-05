import { Client } from "pg";

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return url;
}

export function databaseName(): string {
  return new URL(databaseUrl()).pathname.slice(1);
}

// Holds row locks in a separate open transaction so racing calls queue behind it; release()
// commits (or rolls back) so they contend at the same moment.
export async function holdLock(sql: string, params: unknown[] = []) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  await client.query("BEGIN");
  await client.query(sql, params);
  return {
    async release(outcome: "COMMIT" | "ROLLBACK" = "ROLLBACK") {
      await client.query(outcome);
      await client.end();
    },
  };
}

// Polls pg_stat_activity (no fixed sleep) until `count` sessions wait on a lock.
export async function waitForLockWaiters(count: number, maxPolls = 5_000): Promise<void> {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    for (let poll = 0; poll < maxPolls; poll += 1) {
      const result = await client.query<{ waiting: string }>(
        `SELECT count(*) AS waiting FROM pg_stat_activity
         WHERE datname = current_database() AND wait_event_type = 'Lock'`,
      );
      if (Number(result.rows[0]?.waiting) >= count) return;
    }
    throw new Error(`fewer than ${count} sessions reached the barrier`);
  } finally {
    await client.end();
  }
}

export async function settle<T>(promises: Array<Promise<T>>) {
  const results = await Promise.allSettled(promises);
  return {
    fulfilled: results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])),
    rejected: results.flatMap((result) => (result.status === "rejected" ? [result.reason] : [])),
  };
}
