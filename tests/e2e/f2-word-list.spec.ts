import { expect, test } from "@playwright/test";
import { resetWithModerator, signIn } from "./support";

test.beforeEach(async () => {
  await resetWithModerator();
});

test("adds, edits and deactivates entries as new versions (CG-F2-P)", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Word list" }).click();
  await expect(page.getByRole("heading", { name: "No saved word list yet" })).toBeVisible();

  const draft = page.getByLabel("New entry (word or phrase)");
  await draft.fill("scam");
  await page.keyboard.press("Enter");
  await draft.fill("free followers");
  await page.getByRole("button", { name: "Add entry" }).click();
  await page.getByRole("button", { name: "Save as new version" }).click();
  await expect(page.getByRole("status")).toContainText("Saved version 1");
  await expect(page.getByRole("heading", { name: "Current version: 1" })).toBeVisible();

  await page.getByLabel("Entry 1", { exact: true }).fill("free follower");
  await page.getByRole("checkbox", { name: "Active" }).nth(1).uncheck();
  await page.getByRole("button", { name: "Save as new version" }).click();
  await expect(page.getByRole("status")).toContainText("Saved version 2 with 1 active of 2");

  const history = page.getByRole("table", { name: "Word-list versions, newest first" });
  await expect(history.getByRole("row")).toHaveCount(3);
  await history.getByRole("link", { name: "View version 1" }).click();
  await expect(page.getByRole("heading", { name: /Version 1 \(superseded\)/ })).toBeVisible();
});

test("shows a field error and keeps the list for a duplicate entry (CG-F2-F)", async ({ page }) => {
  await signIn(page);
  await page.goto("/word-list");
  const draft = page.getByLabel("New entry (word or phrase)");
  await draft.fill("scam");
  await page.keyboard.press("Enter");
  await draft.fill(" SCAM ");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Save as new version" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not saved" })).toBeFocused();
  await expect(page.getByLabel("Entry 2", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("This entry repeats an earlier one")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No saved word list yet" })).toBeVisible();
});

test("tells the moderator to refresh when another tab saved first (CG-F2-F)", async ({
  page,
  context,
}) => {
  await signIn(page);
  await page.goto("/word-list");
  const other = await context.newPage();
  await other.goto("/word-list");

  await page.getByLabel("New entry (word or phrase)").fill("scam");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Save as new version" }).click();
  await expect(page.getByRole("status")).toContainText("Saved version 1");

  await other.getByLabel("New entry (word or phrase)").fill("spam");
  await other.keyboard.press("Enter");
  await other.getByRole("button", { name: "Save as new version" }).click();
  await expect(
    other.getByRole("alert").filter({ hasText: "changed since you loaded it" }),
  ).toBeVisible();
  await other.getByRole("button", { name: /Reload the latest list/ }).click();
  await expect(other.getByRole("heading", { name: "Current version: 1" })).toBeVisible();
});
