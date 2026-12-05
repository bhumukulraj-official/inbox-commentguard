import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { Client } from "pg";
import { e2eEnv } from "../../playwright.config";

export default async function globalSetup() {
  const admin = process.env.TEST_DATABASE_ADMIN_URL;
  if (!admin) throw new Error("TEST_DATABASE_ADMIN_URL is required for E2E runs.");

  const client = new Client({ connectionString: admin });
  await client.connect();
  await client.query('DROP DATABASE IF EXISTS "cg_e2e" WITH (FORCE)');
  await client.query('CREATE DATABASE "cg_e2e"');
  await client.end();

  if (existsSync("prisma/migrations")) {
    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: e2eEnv.DATABASE_URL },
      stdio: "pipe",
    });
  }
}
