import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { E2E_EMAIL, E2E_PASSWORD, resetWithModerator, seedAndClassify, signIn } from "./support";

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

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("button, input, select, textarea, summary"))
      .filter((element) => element.offsetParent !== null)
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width < 24 || box.height < 24;
      })
      .map((element) => element.outerHTML.slice(0, 80)),
  );
}

const SCREENS = [
  "/comments",
  "/word-list",
  "/queue?view=queued",
  "/queue?view=decided",
  "/queue?view=appealed",
  "/audit",
];

test.describe("accessibility per screen (S4)", () => {
  test.beforeEach(async () => {
    await resetWithModerator();
  });

  test("login and home have no serious axe issues", async ({ page }) => {
    for (const path of ["/", "/login"]) {
      await page.goto(path);
      expect(await seriousViolations(page), path).toEqual([]);
    }
  });

  test("empty screens have no serious axe issues", async ({ page }) => {
    await signIn(page);
    for (const path of SCREENS) {
      await page.goto(path);
      expect(await seriousViolations(page), path).toEqual([]);
    }
  });

  test("filled screens have no serious axe issues, at desktop and 320 px", async ({ page }) => {
    await signIn(page);
    await seedAndClassify(page, ["scam", "spam"]);
    await page.goto("/queue");
    const first = page.getByRole("article").first();
    await first.getByLabel(/Reason/).fill("synthetic reason");
    await first.getByRole("button", { name: "Hide in preview" }).click();
    await expect(page.getByRole("status")).toContainText("Hidden in this preview");

    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of SCREENS) {
        await page.goto(path);
        expect(await seriousViolations(page), `${path} at ${width}px`).toEqual([]);
        expect(
          await horizontalOverflow(page),
          `${path} overflow at ${width}px`,
        ).toBeLessThanOrEqual(0);
        expect(await smallTargets(page), `${path} targets at ${width}px`).toEqual([]);
      }
    }
  });

  test("login reflows at 320 px and allows paste", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto("/login");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    const password = page.getByLabel("Password");
    await expect(password).not.toHaveAttribute("onpaste", /.*/);
    await password.focus();
    await page.evaluate(() => {
      const input = document.activeElement as HTMLInputElement;
      const data = new DataTransfer();
      data.setData("text/plain", "pasted-value");
      const event = new ClipboardEvent("paste", { clipboardData: data, cancelable: true });
      input.dispatchEvent(event);
      if (!event.defaultPrevented) input.value = "pasted-value";
    });
    await expect(password).toHaveValue("pasted-value");
  });

  test("offers a skip link to the main content", async ({ page }) => {
    await signIn(page);
    await page.goto("/comments");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();
  });
});

test.describe("keyboard-only journey (S4, UI halves of CG-F1…F4)", () => {
  test.beforeEach(async () => {
    await resetWithModerator();
  });

  async function tabTo(page: Page, matches: () => Promise<boolean>, limit = 60) {
    for (let step = 0; step < limit; step += 1) {
      if (await matches()) return;
      await page.keyboard.press("Tab");
    }
    throw new Error("control not reachable by Tab");
  }

  function focusedName(page: Page) {
    return page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element) return "";
      const label = element.id
        ? document.querySelector(`label[for="${element.id}"]`)?.textContent
        : null;
      return (label ?? element.getAttribute("aria-label") ?? element.textContent ?? "").trim();
    });
  }

  async function tabToNamed(page: Page, name: string | RegExp) {
    await tabTo(page, async () => {
      const current = await focusedName(page);
      return typeof name === "string" ? current === name : name.test(current);
    });
  }

  test("signs in, loads the seed, edits the list, classifies, hides and appeals by keyboard", async ({
    page,
  }) => {
    await page.goto("/login");
    await tabToNamed(page, "Email");
    await page.keyboard.type(E2E_EMAIL);
    await page.keyboard.press("Tab");
    await page.keyboard.type(E2E_PASSWORD);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/comments$/);

    await tabToNamed(page, "Load seed fixture");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Loaded 12");

    await tabToNamed(page, "Word list");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/word-list$/);
    await tabToNamed(page, "New entry (word or phrase)");
    await page.keyboard.type("scam");
    await page.keyboard.press("Enter");
    await tabToNamed(page, "Save as new version");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Saved version 1");

    await tabToNamed(page, "Comments");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/comments$/);
    await tabToNamed(page, "Classify new comments");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Classified" })).toContainText(
      "3 flagged",
    );

    await tabToNamed(page, "Review queue");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/queue$/);
    await tabToNamed(page, /^Reason/);
    await page.keyboard.type("synthetic keyboard reason");
    await tabToNamed(page, "Hide in preview");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Hidden in this preview");
    await expect(page.getByRole("status")).toBeFocused();

    await tabToNamed(page, "Decided");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/view=decided/);
    await tabToNamed(page, /^Reason/);
    await page.keyboard.type("brand asked for review");
    await tabToNamed(page, "Record appeal");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Appeal recorded");
  });
});
