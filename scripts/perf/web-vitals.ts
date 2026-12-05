import { type Page, chromium } from "@playwright/test";
import { parseArgs } from "node:util";
import { PERF_EMAIL, PERF_PASSWORD } from "./disposable";

// Web vitals on a throttled mid-range phone profile against a running `next start`.
// Network matches Lighthouse "Slow 4G" (150 ms RTT, 1.6 Mbps down, 750 kbps up); CPU slowed 4x.
// INP is approximated as the longest Event Timing entry for the scripted interactions.

const SLOW_4G = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
};

const OBSERVERS = `
  window.__vitals = { lcp: 0, cls: 0, inp: 0, interactions: 0 };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__vitals.cls += entry.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.interactionId) continue;
      window.__vitals.interactions += 1;
      window.__vitals.inp = Math.max(window.__vitals.inp, entry.duration);
    }
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
`;

interface Vitals {
  lcp: number;
  cls: number;
  inp: number;
  interactions: number;
  scriptTransfer: number;
  scriptDecoded: number;
  totalTransfer: number;
}

async function interact(page: Page, path: string) {
  if (path.startsWith("/queue")) {
    const card = page.getByRole("article").first();
    const reason = card.getByLabel(/Reason/);
    if ((await reason.count()) > 0) {
      await reason.click();
      await page.keyboard.type("synthetic");
    }
    const history = card.locator("summary");
    await ((await history.count()) > 0 ? history.first() : card.getByRole("heading")).click();
  } else {
    await page.locator("td").first().click();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
  }
}

async function measure(page: Page, path: string): Promise<Vitals> {
  const session = await page.context().newCDPSession(page);
  await session.send("Network.enable");
  await session.send("Network.clearBrowserCache");
  await session.send("Network.setCacheDisabled", { cacheDisabled: true });
  await session.send("Network.emulateNetworkConditions", SLOW_4G);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(path, { waitUntil: "load" });
  await page.locator("main h1").waitFor();
  await page.waitForTimeout(1_500);
  await interact(page, path);
  await page.waitForTimeout(1_000);
  const result = await page.evaluate(() => {
    const vitals = (
      window as unknown as { __vitals: Pick<Vitals, "lcp" | "cls" | "inp" | "interactions"> }
    ).__vitals;
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const scripts = resources.filter(
      (entry) => entry.initiatorType === "script" || entry.name.endsWith(".js"),
    );
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    return {
      ...vitals,
      scriptTransfer: scripts.reduce((sum, entry) => sum + entry.transferSize, 0),
      scriptDecoded: scripts.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
      totalTransfer:
        resources.reduce((sum, entry) => sum + entry.transferSize, 0) + navigation.transferSize,
    };
  });
  await session.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await session.detach();
  return result;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
}

async function main() {
  const { values } = parseArgs({ options: { runs: { type: "string" } } });
  const runs = Number(values.runs ?? 3);
  const origin = process.env.APP_ORIGIN ?? "";
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: origin,
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
  });
  await context.addInitScript({ content: OBSERVERS });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill(PERF_EMAIL);
  await page.getByLabel("Password").fill(PERF_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/comments$/);

  console.log(
    "page\tLCP ms\tCLS\tINP ms (interactions)\tJS transfer KB\tJS decoded KB\tall transfer KB",
  );
  for (const path of ["/comments", "/queue?view=queued", "/queue?view=decided"]) {
    const samples: Vitals[] = [];
    for (let run = 0; run < runs; run += 1) samples.push(await measure(page, path));
    const pick = (key: keyof Vitals) => median(samples.map((sample) => sample[key]));
    const inp = pick("inp");
    console.log(
      [
        path,
        pick("lcp").toFixed(0),
        pick("cls").toFixed(3),
        `${inp === 0 ? "< 16" : inp.toFixed(0)} (${pick("interactions")})`,
        (pick("scriptTransfer") / 1024).toFixed(1),
        (pick("scriptDecoded") / 1024).toFixed(1),
        (pick("totalTransfer") / 1024).toFixed(1),
      ].join("\t"),
    );
  }
  await browser.close();
}

main().catch((error: unknown) => {
  console.error("web-vitals failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
