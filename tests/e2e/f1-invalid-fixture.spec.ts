import { expect, test } from "@playwright/test";
import { INVALID_FIXTURE_ORIGIN } from "../../playwright.config";
import { resetWithModerator, signIn } from "./support";

const LIVE_CLAIM = /published|posted to|synced|facebook\.com|instagram\.com|graph\.facebook/i;

test.beforeEach(async () => {
  await resetWithModerator();
});

test("shows field errors for an invalid fixture and keeps the loaded list unchanged (CG-F1-F)", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("button", { name: "Load seed fixture" }).click();
  await expect(page.getByRole("status")).toContainText("Loaded 12 new comment(s)");

  // Same database and session; this server's SEED_FIXTURE_PATH names an invalid synthetic file.
  await page.goto(`${INVALID_FIXTURE_ORIGIN}/comments`);
  const table = page.getByRole("table", { name: "Seeded comments, newest first" });
  await expect(table.getByRole("row")).toHaveCount(13);

  await page.getByRole("button", { name: "Load seed fixture" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Source must be" });
  await expect(alert).toBeFocused();
  await expect(alert).toContainText('Source must be "synthetic" or "client-approved"');
  await expect(alert).toContainText("Live platform data is not accepted");
  await expect(alert.getByRole("listitem")).not.toHaveCount(0);
  await expect(alert).not.toContainText("Synthetic comment in a deliberately invalid fixture");

  await page.reload();
  await expect(table.getByRole("row")).toHaveCount(13);
  await expect(page.getByRole("note")).toContainText("Preview only — not connected to Meta.");
  expect(await page.content()).not.toMatch(LIVE_CLAIM);
});
