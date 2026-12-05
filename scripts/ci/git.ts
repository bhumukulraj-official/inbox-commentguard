import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

export function trackedFiles(): string[] {
  return git(["ls-files", "-z"]).split("\0").filter(Boolean);
}

export function readText(path: string): string | null {
  const buffer = readFileSync(path);
  if (buffer.includes(0)) return null;
  return buffer.toString("utf8");
}

export function baseRef(): string {
  return process.env.BASE_REF || "origin/main";
}

export function report(name: string, problems: string[]): void {
  if (problems.length === 0) {
    console.log(`${name}: ok`);
    return;
  }
  console.error(`${name}: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exitCode = 1;
}
