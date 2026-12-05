import { expect, test } from "@playwright/test";

test("home page renders with the preview-only notice", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "CommentGuard" })).toBeVisible();
  await expect(page.getByText("Preview only — not connected to Meta.")).toBeVisible();
});
