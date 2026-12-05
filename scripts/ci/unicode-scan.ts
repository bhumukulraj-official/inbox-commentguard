import { pathToFileURL } from "node:url";
import { readText, report, trackedFiles } from "./git";

// Fixture comment text may legitimately contain these characters (02-STANDARDS §S2).
const ALLOWED_PREFIXES = ["fixtures/", "tests/fixtures/"];

const INVISIBLE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200D\uFEFF]/;

export function firstInvisible(text: string): { line: number; codePoint: string } | null {
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index++) {
    const match = INVISIBLE.exec(lines[index] ?? "");
    if (match) {
      const codePoint = (match[0].codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0");
      return { line: index + 1, codePoint: `U+${codePoint}` };
    }
  }
  return null;
}

export function scanFiles(files: string[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    if (ALLOWED_PREFIXES.some((prefix) => file.startsWith(prefix))) continue;
    const text = readText(file);
    if (text === null) continue;
    const hit = firstInvisible(text);
    if (hit) problems.push(`${file}:${hit.line}: invisible or bidi character ${hit.codePoint}`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  report("unicode-scan", scanFiles(trackedFiles()));
}
