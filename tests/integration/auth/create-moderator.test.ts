import { spawnSync } from "node:child_process";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { createBusiness, resetDatabase } from "../helpers";

const PASSWORD = "synthetic-owner-password-42";

function runScript(args: string[], input: string) {
  return spawnSync("npx", ["tsx", "scripts/create-moderator.ts", ...args], {
    input,
    encoding: "utf8",
    env: { ...process.env },
    timeout: 60_000,
  });
}

beforeEach(resetDatabase);

describe("create-moderator script", () => {
  it("creates an Argon2id-hashed moderator and never echoes the password", async () => {
    const business = await createBusiness();
    const result = runScript(
      ["--email", "Owner@Example.test", "--business-id", business.id],
      `${PASSWORD}\n`,
    );
    expect(result.status).toBe(0);
    expect(result.stdout + result.stderr).not.toContain(PASSWORD);

    const moderator = await getDb().moderator.findUniqueOrThrow({
      where: { email: "owner@example.test" },
    });
    expect(moderator.businessId).toBe(business.id);
    expect(moderator.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(await getDb().auditEntry.count({ where: { action: "moderator.provision" } })).toBe(1);
  });

  it("refuses a password shorter than 12 characters without printing it", async () => {
    const business = await createBusiness();
    const result = runScript(
      ["--email", "owner@example.test", "--business-id", business.id],
      "short-pw\n",
    );
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).not.toContain("short-pw");
    expect(await getDb().moderator.count()).toBe(0);
  });
});
