import { pathToFileURL } from "node:url";
import { baseRef, git, report } from "./git";

const TEST_FILE = /^(tests\/.*|scripts\/ci\/.*)\.(test|spec)\.tsx?$/;
const TEST_CASE = /\b(?:it|test)(?:\.each\([^)]*\))?\s*\(/g;

export function countCases(source: string): number {
  return source.match(TEST_CASE)?.length ?? 0;
}

export interface TreeSnapshot {
  files: Map<string, string>;
}

export function compareTrees(base: TreeSnapshot, head: TreeSnapshot): string[] {
  const problems: string[] = [];
  let baseTotal = 0;
  let headTotal = 0;
  for (const [file, source] of base.files) {
    baseTotal += countCases(source);
    if (!head.files.has(file)) problems.push(`test file deleted: ${file}`);
  }
  for (const source of head.files.values()) headTotal += countCases(source);
  if (headTotal < baseTotal)
    problems.push(`test case count dropped from ${baseTotal} to ${headTotal}`);
  return problems;
}

function snapshotAt(ref: string | null): TreeSnapshot {
  const listing = ref ? git(["ls-tree", "-r", "--name-only", ref]) : git(["ls-files"]);
  const files = new Map<string, string>();
  for (const file of listing.split("\n").filter((name) => TEST_FILE.test(name))) {
    files.set(file, ref ? git(["show", `${ref}:${file}`]) : git(["show", `:${file}`]));
  }
  return { files };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const base = git(["merge-base", baseRef(), "HEAD"]).trim();
  report("test-count", compareTrees(snapshotAt(base), snapshotAt("HEAD")));
}
