import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

function adminUrl(): URL {
  const raw = process.env.TEST_DATABASE_ADMIN_URL;
  if (!raw) {
    throw new Error(
      "TEST_DATABASE_ADMIN_URL is required: a disposable PostgreSQL server where a throwaway database may be created and dropped.",
    );
  }
  return new URL(raw);
}

export default async function setup(project: TestProject) {
  const admin = adminUrl();
  const databaseName = `cg_test_${process.pid}_${randomBytes(4).toString("hex")}`;
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  await client.query(`CREATE DATABASE "${databaseName}"`);
  await client.end();

  const databaseUrl = new URL(admin.toString());
  databaseUrl.pathname = `/${databaseName}`;

  if (existsSync("prisma/migrations")) {
    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: databaseUrl.toString() },
      stdio: "pipe",
    });
  }

  project.provide("databaseUrl", databaseUrl.toString());

  return async () => {
    const teardown = new Client({ connectionString: admin.toString() });
    await teardown.connect();
    await teardown.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    await teardown.end();
  };
}
