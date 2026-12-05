import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { invalidSubjects } from "./conventional-commits";
import { forbiddenIn } from "./forbidden-hosts";
import { checkProtected } from "./protected-files";
import { findSecrets, scanFiles as scanSecrets } from "./secret-scan";
import { compareTrees, countCases } from "./test-count";
import { firstInvisible, scanFiles as scanUnicode } from "./unicode-scan";

// Planted values are assembled at runtime so this file never contains a real-looking secret.
const plantedGithubToken = ["ghp", "_", "a".repeat(36)].join("");
const plantedKeyHeader = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
const bidiOverride = String.fromCodePoint(0x202e);

function plantedFile(name: string, contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), "cg-ci-"));
  const path = join(dir, name);
  writeFileSync(path, contents);
  return path;
}

describe("secret scan", () => {
  it("flags a planted GitHub token and private key", () => {
    expect(findSecrets(`token = "${plantedGithubToken}"`)).toContain("GitHub token");
    expect(findSecrets(plantedKeyHeader)).toContain("private key");
  });

  it("flags a database URL with a real-looking password but not a fake one", () => {
    expect(
      findSecrets(["postgresql://app:", "Zq81pLmx", "@db.internal:5432/app"].join("")),
    ).toHaveLength(1);
    expect(findSecrets("postgresql://app:fake-password@localhost:5432/app")).toHaveLength(0);
  });

  it("reports the file that holds a planted secret", () => {
    const path = plantedFile("config.ts", `export const key = "${plantedGithubToken}";`);
    expect(scanSecrets([path])).toEqual([`${path}: possible GitHub token`]);
  });
});

describe("invisible character scan", () => {
  it("finds a planted bidi override and reports its line", () => {
    expect(firstInvisible(`ok\nconst a = "${bidiOverride}x";`)).toEqual({
      line: 2,
      codePoint: "U+202E",
    });
  });

  it("flags a planted file but skips the named fixture directory", () => {
    const path = plantedFile("source.ts", `const x = "${bidiOverride}";`);
    expect(scanUnicode([path])).toHaveLength(1);
    expect(scanUnicode(["fixtures/seed-comments.synthetic.json"])).toEqual([]);
  });
});

describe("forbidden platform hosts", () => {
  it("flags Graph API hosts and token query strings", () => {
    expect(forbiddenIn("fetch('https://GRAPH.facebook.com/me')")).toEqual(["graph.facebook.com"]);
    expect(forbiddenIn("url + '?access_token=' + t")).toEqual(["access_token="]);
    expect(forbiddenIn("const host = 'example.test';")).toEqual([]);
  });
});

describe("test-count check", () => {
  it("counts it, test and test.each cases", () => {
    expect(
      countCases("it('a', f); test('b', f); it.each([1])('c', f); test.each([2])('d', f)"),
    ).toBe(4);
  });

  it("fails when a test file is deleted or the case count drops", () => {
    const base = {
      files: new Map([
        ["tests/unit/a.test.ts", "it('x');it('y')"],
        ["tests/unit/b.test.ts", "it('z')"],
      ]),
    };
    const head = { files: new Map([["tests/unit/a.test.ts", "it('x')"]]) };
    expect(compareTrees(base, head)).toEqual([
      "test file deleted: tests/unit/b.test.ts",
      "test case count dropped from 3 to 1",
    ]);
  });

  it("passes when tests are only added", () => {
    const base = { files: new Map([["tests/unit/a.test.ts", "it('x')"]]) };
    const head = { files: new Map([["tests/unit/a.test.ts", "it('x');it('y')"]]) };
    expect(compareTrees(base, head)).toEqual([]);
  });
});

describe("protected-file check", () => {
  it("fails a lockfile or migration change without a trailer or label", () => {
    expect(checkProtected(["package-lock.json", "src/app/page.tsx"], ["feat: x"], [])).toHaveLength(
      1,
    );
    expect(checkProtected(["prisma/migrations/1/migration.sql"], ["feat: x"], [])).toHaveLength(1);
  });

  it("passes with a Protected-Change trailer or the label", () => {
    expect(
      checkProtected(["AGENTS.md"], ["docs: x\n\nProtected-Change: owner approved"], []),
    ).toEqual([]);
    expect(checkProtected([".github/workflows/ci.yml"], ["ci: x"], ["protected-change"])).toEqual(
      [],
    );
  });

  it("ignores unprotected files", () => {
    expect(checkProtected(["src/domain/matcher.ts"], ["feat: x"], [])).toEqual([]);
  });
});

describe("conventional commits", () => {
  it("accepts typed subjects and rejects free text", () => {
    expect(
      invalidSubjects(["feat(seed): load seeded comments", "fix: handle stale version"]),
    ).toEqual([]);
    expect(invalidSubjects(["Updated stuff", "feat:missing space"])).toEqual([
      "Updated stuff",
      "feat:missing space",
    ]);
  });
});
