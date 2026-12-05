import { pathToFileURL } from "node:url";
import { readText, report, trackedFiles } from "./git";

// CG-X-SC2: the one test that asserts these strings are absent is allowed to name them.
export const ALLOWED_FILES = new Set(["tests/integration/security/no-social-platform.test.ts"]);

const FORBIDDEN = ["graph.facebook.com", "facebook.com/v", "instagram.com/api", "access_token="];

export function forbiddenIn(text: string): string[] {
  const lower = text.toLowerCase();
  return FORBIDDEN.filter((needle) => lower.includes(needle));
}

export function scanFiles(files: string[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    if (!(file.startsWith("src/") || file.startsWith("tests/"))) continue;
    if (ALLOWED_FILES.has(file)) continue;
    const text = readText(file);
    if (text === null) continue;
    for (const needle of forbiddenIn(text))
      problems.push(`${file}: forbidden platform string "${needle}"`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  report("forbidden-hosts", scanFiles(trackedFiles()));
}
