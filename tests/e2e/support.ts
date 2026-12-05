import { type Page, expect } from "@playwright/test";
import { Client } from "pg";
import { hashPassword } from "../../src/server/auth/password";
import { e2eEnv } from "../../playwright.config";

export const E2E_EMAIL = "moderator@example.test";
export const E2E_PASSWORD = "synthetic-e2e-password-123";

async function withClient<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: e2eEnv.DATABASE_URL });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

// Wipes the disposable cg_e2e database and provisions one synthetic business and moderator.
export async function resetWithModerator(): Promise<{ businessId: string }> {
  const passwordHash = await hashPassword(E2E_PASSWORD);
  return withClient(async (client) => {
    const tables = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'",
    );
    const names = tables.rows.map((row) => `"${row.tablename}"`).join(", ");
    if (names) await client.query(`TRUNCATE ${names} CASCADE`);
    const business = await client.query<{ id: string }>(
      `INSERT INTO "Business" (id, name, "updatedAt") VALUES (gen_random_uuid(), 'Synthetic Brand', now()) RETURNING id`,
    );
    const businessId = business.rows[0]?.id ?? "";
    await client.query(
      `INSERT INTO "Moderator" (id, "businessId", email, "passwordHash", "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, $3, now())`,
      [businessId, E2E_EMAIL, passwordHash],
    );
    return { businessId };
  });
}

// Loads the synthetic fixture, saves a word list and classifies, through the UI.
export async function seedAndClassify(page: Page, words: string[]): Promise<void> {
  await page.goto("/comments");
  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 12");
  await page.goto("/word-list");
  const draft = page.getByLabel("New entry (word or phrase)");
  for (const word of words) {
    await draft.fill(word);
    await page.keyboard.press("Enter");
  }
  await page.getByRole("button", { name: "Save as new version" }).click();
  await expect(page.getByRole("status")).toContainText("Saved version");
  await page.goto("/comments");
  await page.getByRole("button", { name: "Classify new comments" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Classified" })).toBeVisible();
}

export async function signIn(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_EMAIL);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/comments$/);
}
