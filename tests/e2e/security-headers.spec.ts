import { expect, test } from "@playwright/test";

test("login page loads under the nonce CSP with no violations", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Refused to/i.test(message.text())) violations.push(message.text());
  });
  const response = await page.goto("/login");
  expect(response?.headers()["content-security-policy"]).toContain("'strict-dynamic'");
  expect(response?.headers()["x-frame-options"]).toBe("DENY");
  await expect(page.getByRole("button", { name: /sign in/i })).toBeEnabled();
  await page.getByLabel(/email/i).fill("nobody@example.test");
  expect(violations).toEqual([]);
});
