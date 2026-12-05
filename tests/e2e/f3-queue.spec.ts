import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { resetWithModerator, seedAndClassify, signIn } from "./support";

const fixture = JSON.parse(readFileSync("fixtures/seed-comments.synthetic.json", "utf8")) as {
  comments: Array<{ authorLabel: string; text: string }>;
};
const flagged = fixture.comments.filter((comment) => comment.text.toLowerCase().includes("scam"));
const unflagged = fixture.comments.filter(
  (comment) => !comment.text.toLowerCase().includes("scam"),
);

test.beforeEach(async () => {
  await resetWithModerator();
});

test("queues only flagged comments, with matched entries, and keeps unflagged ones out (CG-F3-P)", async ({
  page,
}) => {
  await signIn(page);
  await seedAndClassify(page, ["scam"]);
  await page.goto("/queue");

  await expect(
    page.getByRole("heading", { name: `Waiting for review (${flagged.length})` }),
  ).toBeVisible();
  const cards = page.getByRole("article");
  await expect(cards).toHaveCount(flagged.length);
  for (const comment of flagged) {
    const card = cards.filter({ hasText: comment.authorLabel });
    await expect(card).toHaveCount(1);
    await expect(card.locator("mark").first()).toHaveText(/scam/i);
  }
  for (const comment of unflagged) {
    await expect(cards.filter({ hasText: comment.authorLabel })).toHaveCount(0);
  }
});
