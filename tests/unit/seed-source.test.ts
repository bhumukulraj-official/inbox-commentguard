import path from "node:path";
import { describe, expect, it } from "vitest";
import { ValidationError } from "@/server/errors";
import { resolveFixturePath } from "@/server/seed-source";

const root = "/srv/app";

describe("resolveFixturePath (CG-F1-F)", () => {
  it("accepts a JSON file inside fixtures/", () => {
    expect(resolveFixturePath("fixtures/seed-comments.synthetic.json", root)).toBe(
      path.join(root, "fixtures", "seed-comments.synthetic.json"),
    );
  });

  it.each([
    "../etc/passwd.json",
    "fixtures/../.env.json",
    "/etc/seed.json",
    "fixtures",
    "fixtures/seed.txt",
    "fixturesX/seed.json",
  ])("rejects %s", (configured) => {
    expect(() => resolveFixturePath(configured, root)).toThrow(ValidationError);
  });
});
