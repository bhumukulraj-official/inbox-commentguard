import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { Client } from "pg";
import { describe, expect, it } from "vitest";

// Uses its own throwaway database on the same disposable server as the suite.
function adminUrl(): string {
  const raw = process.env.TEST_DATABASE_ADMIN_URL;
  if (!raw) throw new Error("TEST_DATABASE_ADMIN_URL is required");
  return raw;
}

async function withAdmin<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: adminUrl() });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

function run(command: string, args: string[], databaseUrl: string): string {
  return execFileSync(command, args, {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
    stdio: "pipe",
  });
}

describe("migrations (ADR-002, §S6)", () => {
  it("apply to an empty database, then again after seeding with nothing pending", async () => {
    const name = `cg_migrate_${randomBytes(4).toString("hex")}`;
    const url = new URL(adminUrl());
    url.pathname = `/${name}`;
    const databaseUrl = url.toString();
    await withAdmin((client) => client.query(`CREATE DATABASE "${name}"`));
    try {
      run("npx", ["prisma", "migrate", "deploy"], databaseUrl);
      run("npx", ["tsx", "prisma/seed.ts"], databaseUrl);
      const second = run("npx", ["prisma", "migrate", "deploy"], databaseUrl);
      expect(second).toMatch(/No pending migrations/i);

      const client = new Client({ connectionString: databaseUrl });
      await client.connect();
      try {
        const applied = await client.query<{ count: string }>(
          `SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
        );
        const onDisk = readdirSync("prisma/migrations", { withFileTypes: true }).filter((entry) =>
          entry.isDirectory(),
        ).length;
        expect(Number(applied.rows[0]?.count)).toBe(onDisk);
        const seeded = await client.query<{ count: string }>(`SELECT count(*) FROM "WordList"`);
        expect(Number(seeded.rows[0]?.count)).toBe(1);
        const triggers = await client.query<{ tgname: string }>(
          `SELECT tgname FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname`,
        );
        expect(triggers.rows.map((row) => row.tgname)).toEqual([
          "AuditEntry_append_only",
          "ModerationDecision_append_only",
        ]);
      } finally {
        await client.end();
      }
    } finally {
      await withAdmin((client) => client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`));
    }
  }, 120_000);
});
