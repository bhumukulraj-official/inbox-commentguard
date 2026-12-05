import { Client } from "pg";
import { describe, expect, it } from "vitest";

describe("integration database harness", () => {
  it("runs against a throwaway database created for this run", async () => {
    const url = new URL(process.env.DATABASE_URL ?? "");
    expect(url.pathname).toMatch(/^\/cg_test_\d+_[0-9a-f]{8}$/);

    const client = new Client({ connectionString: url.toString() });
    await client.connect();
    const result = await client.query<{ name: string }>("SELECT current_database() AS name");
    await client.end();
    expect(`/${result.rows[0]?.name}`).toBe(url.pathname);
  });
});
