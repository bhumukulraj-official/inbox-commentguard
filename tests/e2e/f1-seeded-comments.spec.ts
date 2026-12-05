import { expect, test } from "@playwright/test";
import { resetWithModerator, signIn } from "./support";

const LIVE_CLAIM = /published|posted to|facebook\.com|instagram\.com|graph\.facebook/i;

test.beforeEach(async () => {
  await resetWithModerator();
});

test("loads the approved fixture once with source label and stable IDs (CG-F1-P)", async ({
  page,
}) => {
  await signIn(page);
  await expect(page.getByRole("heading", { name: "No seeded comments yet" })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Preview only — not connected to Meta.");

  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 12 new comment(s)");
  const table = page.getByRole("table", { name: "Seeded comments, newest first" });
  await expect(table.getByRole("row")).toHaveCount(13);
  await expect(page.getByText("from a Synthetic fixture")).toBeVisible();
  await expect(table.getByRole("cell", { name: "Synthetic", exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Loaded 0 new comment(s); 12 were already loaded",
  );
  await expect(table.getByRole("row")).toHaveCount(13);
  expect(await page.content()).not.toMatch(LIVE_CLAIM);
});

test("renders hostile fixture text as text, not markup (CG-F1-F)", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByText("<script>", { exact: false })).toBeVisible();
  expect(await page.locator("table script").count()).toBe(0);
});

test("redirects an anonymous visitor to sign in (CG-F1-F)", async ({ page }) => {
  await page.goto("/comments");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to CommentGuard" })).toBeVisible();
});

test("signs out and ends the session", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/comments");
  await expect(page).toHaveURL(/\/login$/);
});
