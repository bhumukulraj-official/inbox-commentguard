import { type Page, expect, test } from "@playwright/test";
import { resetWithModerator, seedAndClassify, signIn } from "./support";

const SCREENS = [
  "/comments",
  "/word-list",
  "/queue?view=queued",
  "/queue?view=decided",
  "/queue?view=appealed",
  "/audit",
];

// Status words, notices, hints and messages: WCAG 1.4.3 needs 4.5:1 for normal-size text.
const TEXT_SELECTORS = [
  ".status-text",
  ".error-text",
  ".error-summary",
  ".notice",
  ".hint",
  ".empty-state",
  "td[data-label='Status']",
  "td[data-label='Flags']",
  "td[data-label='Source']",
  ".card p",
  "mark",
  "button:not(:disabled)",
  "a",
].join(", ");

interface Measured {
  name: string;
  ratio: number;
}

// Runs in the browser. Colours are composited over the nearest opaque ancestor background,
// and element opacity (used by disabled buttons) is applied to both colours.
const contrastScript = `
  window.__contrast = (() => {
    function parse(value) {
      const parts = value.match(/[\\d.]+/g) || ["0", "0", "0", "0"];
      return { r: +parts[0], g: +parts[1], b: +parts[2], a: parts[3] === undefined ? 1 : +parts[3] };
    }
    function over(top, bottom) {
      const a = top.a + bottom.a * (1 - top.a);
      return {
        r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
        g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
        b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
        a,
      };
    }
    function backgroundBehind(element) {
      const layers = [];
      for (let node = element; node; node = node.parentElement) {
        const colour = parse(getComputedStyle(node).backgroundColor);
        if (colour.a > 0) layers.push(colour);
        if (colour.a === 1) break;
      }
      let result = { r: 255, g: 255, b: 255, a: 1 };
      for (const layer of layers.reverse()) result = over(layer, result);
      return result;
    }
    function opacityOf(element) {
      let value = 1;
      for (let node = element; node; node = node.parentElement) {
        value *= parseFloat(getComputedStyle(node).opacity);
      }
      return value;
    }
    function luminance({ r, g, b }) {
      const [lr, lg, lb] = [r, g, b].map((channel) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    }
    function ratio(one, two) {
      const [light, dark] = [luminance(one), luminance(two)].sort((x, y) => y - x);
      return (light + 0.05) / (dark + 0.05);
    }
    function nameOf(element) {
      const text = (element.getAttribute("aria-label") || element.textContent || "").trim();
      return element.tagName.toLowerCase() + "." + element.className + " " + text.slice(0, 30);
    }
    return {
      text(element) {
        const parent = element.parentElement ? backgroundBehind(element.parentElement) : { r: 255, g: 255, b: 255, a: 1 };
        const own = parse(getComputedStyle(element).backgroundColor);
        const opacity = opacityOf(element);
        const background = over({ ...own, a: own.a * opacity }, parent);
        const colour = parse(getComputedStyle(element).color);
        const foreground = over({ ...colour, a: colour.a * opacity }, background);
        return { name: nameOf(element), ratio: ratio(foreground, background) };
      },
      ring(element) {
        const ring = parse(getComputedStyle(element).outlineColor);
        const background = backgroundBehind(element.parentElement || element);
        return { name: nameOf(element), ratio: ratio(over(ring, background), background) };
      },
    };
  })();
`;

async function textContrast(page: Page, selector: string): Promise<Measured[]> {
  await page.evaluate(contrastScript);
  return page.evaluate((query) => {
    const tool = (window as unknown as { __contrast: { text(element: Element): Measured } })
      .__contrast;
    return Array.from(document.querySelectorAll<HTMLElement>(query))
      .filter((element) => element.offsetParent !== null)
      .filter((element) => (element.textContent ?? "").trim() !== "")
      .map((element) => tool.text(element));
  }, selector);
}

// Tabs through the page and measures the focus ring of each stop against what is behind it.
async function focusRingContrast(page: Page, limit = 150): Promise<Measured[]> {
  await page.evaluate(contrastScript);
  const results: Measured[] = [];
  const seen = new Set<string>();
  for (let step = 0; step < limit; step += 1) {
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element || element === document.body) return null;
      const tool = (window as unknown as { __contrast: { ring(element: Element): Measured } })
        .__contrast;
      const box = element.getBoundingClientRect();
      return { key: `${box.top + scrollY}:${box.left + scrollX}`, ...tool.ring(element) };
    });
    if (stop === null || seen.has(stop.key)) break;
    seen.add(stop.key);
    results.push({ name: stop.name, ratio: stop.ratio });
  }
  return results;
}

function below(measured: Measured[], minimum: number): string[] {
  return measured
    .filter((entry) => entry.ratio < minimum)
    .map((entry) => `${entry.name}: ${entry.ratio.toFixed(2)}:1`);
}

// The comments route streams a loading screen first; measure only the finished page.
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("main h1")).toBeVisible();
}

test.beforeEach(async () => {
  await resetWithModerator();
});

test("status text, badges and messages meet 4.5:1 and focus rings meet 3:1 (S4, WCAG 1.4.3, 1.4.11)", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Password").fill("wrong-synthetic-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();
  expect(below(await textContrast(page, TEXT_SELECTORS), 4.5), "/login text").toEqual([]);
  await page.goto("/login");
  expect(below(await focusRingContrast(page), 3), "/login ring").toEqual([]);

  await signIn(page);
  await seedAndClassify(page, ["scam", "spam"]);
  await page.goto("/queue");
  const first = page.getByRole("article").first();
  await first.getByRole("button", { name: "Hide in preview" }).click();
  await expect(first.getByRole("alert")).toContainText("Give a reason");
  expect(below(await textContrast(page, TEXT_SELECTORS), 4.5), "/queue error").toEqual([]);
  await first.getByLabel(/Reason/).fill("synthetic reason");
  await first.getByRole("button", { name: "Hide in preview" }).click();
  await expect(page.getByRole("status")).toContainText("Hidden in this preview");
  expect(below(await textContrast(page, TEXT_SELECTORS), 4.5), "/queue status").toEqual([]);

  const counted: string[] = [];
  for (const path of SCREENS) {
    await open(page, path);
    const text = await textContrast(page, TEXT_SELECTORS);
    expect(text.length, `${path} text measured`).toBeGreaterThan(5);
    expect(below(text, 4.5), `${path} text`).toEqual([]);
    await open(page, path);
    const rings = await focusRingContrast(page);
    expect(rings.length, `${path} focus stops`).toBeGreaterThan(0);
    expect(below(rings, 3), `${path} ring`).toEqual([]);
    const lowest = (entries: Measured[]) => Math.min(...entries.map((entry) => entry.ratio));
    counted.push(
      `${path}: ${text.length} text elements (lowest ${lowest(text).toFixed(2)}:1), ` +
        `${rings.length} focus stops (lowest ring ${lowest(rings).toFixed(2)}:1)`,
    );
  }
  test.info().annotations.push({ type: "contrast", description: counted.join("; ") });
});

test("disabled controls are measured for the record; WCAG 1.4.3 exempts them", async ({ page }) => {
  await signIn(page);
  await page.goto("/word-list");
  const save = page.getByRole("button", { name: "Save as new version" });
  await expect(save).toBeDisabled();
  const [measured] = await textContrast(page, "button:disabled");
  expect(measured).toBeDefined();
  test.info().annotations.push({
    type: "disabled contrast (informational)",
    description: `${measured?.name}: ${measured?.ratio.toFixed(2)}:1`,
  });
});

test("with prefers-reduced-motion every transition and animation is effectively off (S4, WCAG 2.3.3)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await seedAndClassify(page, ["scam"]);
  for (const path of ["/login", ...SCREENS]) {
    await open(page, path);
    const moving = await page.evaluate(() => {
      const seconds = (value: string) =>
        Math.max(
          ...value.split(",").map((part) => {
            const amount = parseFloat(part);
            return part.trim().endsWith("ms") ? amount / 1000 : amount;
          }),
        );
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) return ["media not applied"];
      return Array.from(document.querySelectorAll<HTMLElement>("*"))
        .filter((element) => {
          const style = getComputedStyle(element);
          return (
            seconds(style.transitionDuration) > 0.001 ||
            seconds(style.animationDuration) > 0.001 ||
            style.scrollBehavior === "smooth"
          );
        })
        .map((element) => element.tagName.toLowerCase());
    });
    expect(moving, path).toEqual([]);
  }
});
