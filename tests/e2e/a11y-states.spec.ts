import AxeBuilder from "@axe-core/playwright";
import { type Locator, type Page, expect, test } from "@playwright/test";
import { INVALID_FIXTURE_ORIGIN } from "../../playwright.config";
import { E2E_EMAIL, resetWithModerator, seedAndClassify, signIn } from "./support";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
    );
}

function card(page: Page, author: string): Locator {
  return page.getByRole("article").filter({ hasText: author });
}

test.beforeEach(async () => {
  await resetWithModerator();
});

test.describe("axe on error and conflict states (S4)", () => {
  test("login error has no serious axe issues", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(E2E_EMAIL);
    await page.getByLabel("Password").fill("wrong-synthetic-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test("word-list duplicate error and stale-save conflict have no serious axe issues", async ({
    page,
    context,
  }) => {
    await signIn(page);
    await page.goto("/word-list");
    const draft = page.getByLabel("New entry (word or phrase)");
    await draft.fill("scam");
    await page.keyboard.press("Enter");
    await draft.fill(" SCAM ");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Save as new version" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "not saved" })).toBeVisible();
    expect(await seriousViolations(page), "duplicate").toEqual([]);

    const other = await context.newPage();
    await other.goto("/word-list");
    await page.getByRole("button", { name: "Remove" }).last().click();
    await page.getByRole("button", { name: "Save as new version" }).click();
    await expect(page.getByRole("status")).toContainText("Saved version 1");
    await other.getByLabel("New entry (word or phrase)").fill("spam");
    await other.keyboard.press("Enter");
    await other.getByRole("button", { name: "Save as new version" }).click();
    await expect(
      other.getByRole("alert").filter({ hasText: "changed since you loaded it" }),
    ).toBeVisible();
    expect(await seriousViolations(other), "conflict").toEqual([]);
  });

  test("invalid fixture error has no serious axe issues", async ({ page }) => {
    await signIn(page);
    await page.goto(`${INVALID_FIXTURE_ORIGIN}/comments`);
    await page.getByRole("button", { name: "Load seed fixture" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Source must be" })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test("stale decision on the queue has no serious axe issues, at desktop and 320 px", async ({
    page,
    context,
  }) => {
    await signIn(page);
    await seedAndClassify(page, ["scam"]);
    await page.goto("/queue");
    const other = await context.newPage();
    await other.goto("/queue");
    await card(page, "Synthetic User 10").getByRole("button", { name: "Allow" }).click();
    await expect(page.getByRole("status")).toContainText("Allowed in this preview");

    const stale = card(other, "Synthetic User 10");
    await stale.getByLabel(/Reason/).fill("late hide");
    await stale.getByRole("button", { name: "Hide in preview" }).click();
    await expect(stale.getByRole("alert")).toContainText("changed since you loaded it");
    for (const width of [1280, 320]) {
      await other.setViewportSize({ width, height: 800 });
      expect(await seriousViolations(other), `stale at ${width}px`).toEqual([]);
    }
  });
});

test.describe("queue decision buttons and announcements (S4)", () => {
  test("each decision button's accessible name identifies its comment", async ({ page }) => {
    await signIn(page);
    await seedAndClassify(page, ["scam", "spam"]);
    await page.goto("/queue");
    await card(page, "Synthetic User 02")
      .getByLabel(/Reason/)
      .fill("synthetic reason");
    await card(page, "Synthetic User 02").getByRole("button", { name: "Hide in preview" }).click();
    await expect(page.getByRole("status")).toContainText("Hidden in this preview");

    for (const view of ["queued", "decided"]) {
      await page.goto(`/queue?view=${view}`);
      const cards = page.getByRole("article");
      const count = await cards.count();
      expect(count, view).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        const item = cards.nth(index);
        const heading = ((await item.getByRole("heading").textContent()) ?? "").trim();
        const author = heading.split(" · ")[0] ?? "";
        expect(author, view).not.toBe("");
        const buttons = item.locator(".decision-controls button");
        expect(await buttons.count(), `${view} ${author}`).toBeGreaterThan(0);
        for (const button of await buttons.all()) {
          await expect(button).toHaveAccessibleName(new RegExp(`\\b${author}\\b`));
        }
      }
    }
  });

  test("live-region announcements are short and never repeat comment text", async ({ page }) => {
    await signIn(page);
    await seedAndClassify(page, ["scam"]);
    const status = page.getByRole("status");
    const commentText = "SCAM alert, do not buy from this page";

    async function expectAnnouncement(expected: string) {
      await expect(status).toHaveText(
        `Synthetic User 02: ${expected} Nothing was changed on Meta.`,
      );
      const text = (await status.textContent()) ?? "";
      expect(text.length).toBeLessThanOrEqual(120);
      expect(text).not.toContain(commentText);
    }

    await page.goto("/queue");
    const item = card(page, "Synthetic User 02");
    await expect(item).toContainText(commentText);
    await item.getByLabel(/Reason/).fill("synthetic reason");
    await item.getByRole("button", { name: "Hide in preview" }).click();
    await expectAnnouncement("Hidden in this preview.");

    await page.goto("/queue?view=decided");
    await item.getByLabel(/Reason/).fill("synthetic appeal reason");
    await item.getByRole("button", { name: "Record appeal" }).click();
    await expectAnnouncement(
      "Appeal recorded. The comment stays hidden until the appeal is resolved.",
    );

    await page.goto("/queue?view=appealed");
    await item.getByLabel(/Reason/).fill("synthetic uphold reason");
    await item.getByRole("button", { name: "Uphold appeal (keep hidden)" }).click();
    await expectAnnouncement("Appeal upheld; the comment stays hidden in this preview.");

    await page.goto("/queue?view=decided");
    await item.getByRole("button", { name: "Unhide (allow)" }).click();
    await expectAnnouncement("Unhidden in this preview; the comment is now allowed.");
  });
});
