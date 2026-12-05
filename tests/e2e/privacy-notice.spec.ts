import { expect, test } from "@playwright/test";
import { resetWithModerator, signIn } from "./support";

test.beforeEach(async () => {
  await resetWithModerator();
});

test("the comments page states what is stored and the client's grievance contact (§S3)", async ({
  page,
}) => {
  await signIn(page);
  const notice = page.getByRole("region", { name: "What this preview stores" });
  await expect(notice).toContainText("author label");
  await expect(notice).toContainText("audit trail holds no comment text");
  await expect(notice).toContainText("Nothing is sent to a social platform");
  await expect(notice).toContainText("grievance@example.test");
});
