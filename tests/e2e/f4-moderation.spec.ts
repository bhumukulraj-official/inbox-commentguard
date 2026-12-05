import { type Locator, type Page, expect, test } from "@playwright/test";
import { resetWithModerator, seedAndClassify, signIn } from "./support";

test.beforeEach(async () => {
  await resetWithModerator();
});

function card(page: Page, author: string): Locator {
  return page.getByRole("article").filter({ hasText: author });
}

test("hides, unhides and shows the history in order (CG-F4-P)", async ({ page }) => {
  await signIn(page);
  await seedAndClassify(page, ["scam"]);
  await page.getByRole("link", { name: "Review queue" }).click();
  await expect(page.getByText("Preview only: this does not change anything on Meta")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Waiting for review (3)" })).toBeVisible();

  const item = card(page, "Synthetic User 02");
  await item.getByRole("button", { name: "Hide in preview" }).click();
  await expect(item.getByRole("alert")).toContainText("Give a reason");

  await item.getByLabel(/Reason/).fill("scam accusation without evidence");
  await item.getByRole("button", { name: "Hide in preview" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Synthetic User 02: Hidden in this preview.",
  );
  await expect(page.getByRole("status")).toContainText("Nothing was changed on Meta.");
  await expect(page.getByRole("heading", { name: "Waiting for review (2)" })).toBeVisible();

  await page.getByRole("link", { name: "Decided" }).click();
  const decided = card(page, "Synthetic User 02");
  await expect(decided).toContainText("Hidden in preview");
  await decided.getByRole("button", { name: "Unhide (allow)" }).click();
  await expect(page.getByRole("status")).toContainText("Unhidden in this preview");
  await expect(decided).toContainText("Allowed in preview");
  await decided.getByText("History (2)").click();
  await expect(decided.locator("details li").nth(0)).toContainText("Hidden by moderator:");
  await expect(decided.locator("details li").nth(0)).toContainText(
    "reason: scam accusation without evidence",
  );
  await expect(decided.locator("details li").nth(1)).toContainText("Unhidden by moderator:");
  expect(await page.content()).not.toMatch(/published|sent to meta/i);
});

test("records an appeal and overturns it (CG-F4-P, CG-05)", async ({ page }) => {
  await signIn(page);
  await seedAndClassify(page, ["scam"]);
  await page.goto("/queue");
  const item = card(page, "Synthetic User 03");
  await item.getByLabel(/Reason/).fill("scam link");
  await item.getByRole("button", { name: "Hide in preview" }).click();
  await expect(page.getByRole("status")).toContainText("Hidden in this preview");

  await page.getByRole("link", { name: "Decided" }).click();
  const hidden = card(page, "Synthetic User 03");
  await hidden.getByLabel(/Reason/).fill("brand asked for a second look");
  await hidden.getByRole("button", { name: "Record appeal" }).click();
  await expect(page.getByRole("status")).toContainText("Appeal recorded");

  await page.getByRole("link", { name: "Appealed" }).click();
  const appealed = card(page, "Synthetic User 03");
  await expect(appealed).toContainText("Appealed — hidden while under review");
  await appealed.getByLabel(/Reason/).fill("word used about other accounts");
  await appealed.getByRole("button", { name: "Overturn appeal (allow)" }).click();
  await expect(page.getByRole("status")).toContainText("Appeal overturned");
  await expect(page.getByRole("heading", { name: "Appealed (0)" })).toBeVisible();

  await page.getByRole("link", { name: "Audit trail" }).click();
  const audit = page.getByRole("table", { name: /Audit entries/ });
  await expect(audit.getByRole("cell", { name: "appeal.resolve" })).toBeVisible();
  await expect(audit.getByRole("cell", { name: "appeal.record" })).toBeVisible();
  await expect(audit).not.toContainText("word used about other accounts");
});

test("asks the moderator to refresh after a stale decision (CG-F4-F)", async ({
  page,
  context,
}) => {
  await signIn(page);
  await seedAndClassify(page, ["scam"]);
  await page.goto("/queue");
  const other = await context.newPage();
  await other.goto("/queue");

  const first = card(page, "Synthetic User 10");
  await first.getByRole("button", { name: "Allow" }).click();
  await expect(page.getByRole("status")).toContainText("Allowed in this preview");

  await other.bringToFront();
  const stale = card(other, "Synthetic User 10");
  await stale.getByLabel(/Reason/).fill("late hide");
  await stale.getByRole("button", { name: "Hide in preview" }).click();
  await expect(stale.getByRole("alert")).toContainText("changed since you loaded it");
  await expect(stale.getByRole("alert")).toBeFocused();
  await stale.getByRole("button", { name: "Refresh this page" }).click();
  await expect(other.getByRole("heading", { name: "Waiting for review (2)" })).toBeVisible();
});

test("shows an empty queue when nothing is flagged", async ({ page }) => {
  await signIn(page);
  await page.goto("/queue");
  await expect(page.getByText("No flagged comments are waiting for review.")).toBeVisible();
});
