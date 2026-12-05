import { type Page, expect, test } from "@playwright/test";
import { resetWithModerator, signIn } from "./support";

test.beforeEach(async () => {
  await resetWithModerator();
});

async function saveWords(page: Page, words: string[]) {
  await page.goto("/word-list");
  const draft = page.getByLabel("New entry (word or phrase)");
  for (const word of words) {
    await draft.fill(word);
    await page.keyboard.press("Enter");
  }
  await page.getByRole("button", { name: "Save as new version" }).click();
  await expect(page.getByRole("status")).toContainText("Saved version");
}

test("flags literal matches with entries, positions and list version (CG-F3-P)", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 12");
  await saveWords(page, ["scam", "free followers", "spam", "धोखा"]);

  await page.goto("/comments");
  await page.getByRole("button", { name: "Classify new comments" }).click();
  const summary = page.getByRole("status").filter({ hasText: "Classified" });
  await expect(summary).toContainText("Classified 12 comment(s) with word-list version 1");
  await expect(summary).toContainText("7 flagged and queued for review, 5 not flagged");

  const table = page.getByRole("table", { name: "Seeded comments, newest first" });
  const scamRow = table.getByRole("row").filter({ hasText: "Synthetic User 03" });
  await expect(scamRow).toContainText("Flagged (list v1)");
  await expect(scamRow).toContainText("“scam” at characters 6–10");
  await expect(scamRow.locator("mark")).toHaveText("scam");
  await expect(scamRow).toContainText("Queued for review");

  const spacedRow = table.getByRole("row").filter({ hasText: "Synthetic User 09" });
  await expect(spacedRow).toContainText("No match (list v1)");
  await expect(spacedRow).toContainText("Classified — no match");

  await page.getByRole("button", { name: "Classify new comments" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Classified" })).toContainText(
    "Classified 0 comment(s)",
  );
});

test("tells the moderator to add words when the list is empty (CG-F3-F)", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 12");
  await page.getByRole("button", { name: "Classify new comments" }).click();
  await expect(page.getByRole("status").filter({ hasText: "no active entries" })).toBeVisible();
  await expect(page.getByText("Not classified").first()).toBeVisible();
});
