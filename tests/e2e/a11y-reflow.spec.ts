import { type Page, expect, test } from "@playwright/test";
import { Client } from "pg";
import { e2eEnv } from "../../playwright.config";
import { resetWithModerator, seedAndClassify, signIn } from "./support";

// 1280 x 800 CSS px at 200% browser zoom lays out like a 640 x 400 viewport.
const ZOOM_200 = { width: 640, height: 400 };

const SCREENS = [
  "/comments",
  "/word-list",
  "/queue?view=queued",
  "/queue?view=decided",
  "/queue?view=appealed",
  "/audit",
];

// Synthetic layout fixtures: unbroken text, a long unbroken author label and right-to-left text.
const LAYOUT_COMMENTS = [
  {
    id: "a11y-long",
    author: `Synthetic${"Author".repeat(15)}`,
    text: `scam${"x".repeat(1200)}`,
  },
  {
    id: "a11y-rtl",
    author: "مستخدم اصطناعي",
    text: "هذا التعليق الاصطناعي يقول scam ثم يكمل بالعربية من اليمين إلى اليسار",
  },
  {
    id: "a11y-url",
    author: "Synthetic Long URL",
    text: `scam https://example.test/${"segment/".repeat(60)}end`,
  },
];

async function insertLayoutComments(businessId: string) {
  const client = new Client({ connectionString: e2eEnv.DATABASE_URL });
  await client.connect();
  try {
    for (const [index, comment] of LAYOUT_COMMENTS.entries()) {
      await client.query(
        `INSERT INTO "Comment" (id, "businessId", "seedCommentId", source, "authorLabel", text, "postedAt", status, "updatedAt")
         VALUES (gen_random_uuid(), $1, $2, 'synthetic', $3, $4, now() - ($5 || ' minutes')::interval, 'received', now())`,
        [businessId, comment.id, comment.author, comment.text, String(index)],
      );
    }
  } finally {
    await client.end();
  }
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

// Comment text that is wider than its box would be clipped or need its own scrollbar.
async function overflowingText(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>(".comment-text, .card h3, td"))
      .filter((element) => element.offsetParent !== null)
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map((element) => element.outerHTML.slice(0, 80)),
  );
}

// Tabs through the page and returns every focus stop whose ring is missing or off screen.
async function hiddenFocus(page: Page, limit = 150): Promise<string[]> {
  const problems: string[] = [];
  let first: string | null = null;
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const visibleWidth = Math.min(box.right, innerWidth) - Math.max(box.left, 0);
      const visibleHeight = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
      const ring = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
      let covered = false;
      if (visibleWidth > 0 && visibleHeight > 0) {
        const x = Math.max(box.left, 0) + visibleWidth / 2;
        const y = Math.max(box.top, 0) + visibleHeight / 2;
        const hit = document.elementFromPoint(x, y);
        covered = hit !== null && !element.contains(hit) && !hit.contains(element);
      }
      const name = `${element.tagName.toLowerCase()} ${(
        element.getAttribute("aria-label") ??
        element.textContent ??
        ""
      )
        .trim()
        .slice(0, 40)}`;
      const marker = `${name}@${Math.round(box.top + scrollY)}:${Math.round(box.left + scrollX)}`;
      return { name, marker, ring, onScreen: visibleWidth > 0 && visibleHeight > 0, covered };
    });
    if (stop === null) break;
    if (stop.marker === first) break;
    first ??= stop.marker;
    if (!stop.ring) problems.push(`no focus ring: ${stop.name}`);
    if (!stop.onScreen) problems.push(`off screen: ${stop.name}`);
    if (stop.covered) problems.push(`covered: ${stop.name}`);
  }
  return problems;
}

// The comments route streams a loading screen first; measure only the finished page.
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible();
}

test.beforeEach(async () => {
  await resetWithModerator();
});

test("at 200% zoom every screen reflows and keeps focus visible (S4, WCAG 1.4.10, 2.4.7, 2.4.11)", async ({
  page,
}) => {
  await page.setViewportSize(ZOOM_200);
  await page.goto("/login");
  expect(await horizontalOverflow(page), "/login overflow").toBeLessThanOrEqual(0);
  expect(await hiddenFocus(page), "/login focus").toEqual([]);

  await signIn(page);
  await seedAndClassify(page, ["scam", "spam"]);
  await page.goto("/queue");
  const first = page.getByRole("article").first();
  await first.getByLabel(/Reason/).fill("synthetic reason");
  await first.getByRole("button", { name: "Hide in preview" }).click();
  await expect(page.getByRole("status")).toContainText("Hidden in this preview");

  for (const path of SCREENS) {
    await open(page, path);
    expect(await horizontalOverflow(page), `${path} overflow`).toBeLessThanOrEqual(0);
    expect(await overflowingText(page), `${path} clipped text`).toEqual([]);
    expect(await hiddenFocus(page), `${path} focus`).toEqual([]);
  }
});

test("long unbroken, Devanagari and right-to-left comments keep the layout intact at 320 px and 200% zoom (S4)", async ({
  page,
}) => {
  const { businessId } = await resetWithModerator();
  await insertLayoutComments(businessId);
  await signIn(page);
  await seedAndClassify(page, ["scam", "धोखा"]);

  await page.goto("/queue");
  for (const author of ["Synthetic User 07", "مستخدم اصطناعي", "Synthetic Long URL"]) {
    await expect(page.getByRole("article").filter({ hasText: author })).toBeVisible();
  }
  const devanagari = page.getByRole("article").filter({ hasText: "Synthetic User 07" });
  await expect(devanagari.locator("mark")).toHaveText("धोखा");
  const rtl = page.getByRole("article").filter({ hasText: "مستخدم اصطناعي" });
  await expect(rtl.locator("mark")).toHaveText("scam");

  const long = page.getByRole("article").filter({ hasText: "Synthetic Long URL" });
  await long.getByLabel(/Reason/).fill("synthetic reason");
  await long.getByRole("button", { name: "Hide in preview" }).click();
  await expect(page.getByRole("status")).toContainText("Hidden in this preview");

  for (const size of [{ width: 320, height: 700 }, ZOOM_200]) {
    await page.setViewportSize(size);
    for (const path of ["/comments", "/queue?view=queued", "/queue?view=decided", "/audit"]) {
      await open(page, path);
      const label = `${path} at ${size.width}px`;
      expect(await horizontalOverflow(page), `${label} overflow`).toBeLessThanOrEqual(0);
      expect(await overflowingText(page), `${label} clipped text`).toEqual([]);
    }
  }
});
