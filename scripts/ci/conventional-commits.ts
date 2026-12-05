import { pathToFileURL } from "node:url";
import { baseRef, git, report } from "./git";

const SUBJECT =
  /^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-z0-9-]+\))?!?: \S.{0,70}$/;

export function invalidSubjects(subjects: string[]): string[] {
  return subjects
    .filter((subject) => subject && !subject.startsWith("Merge "))
    .filter((subject) => !SUBJECT.test(subject));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const base = git(["merge-base", baseRef(), "HEAD"]).trim();
  const subjects = git(["log", "--format=%s", `${base}..HEAD`]).split("\n");
  if (process.env.PR_TITLE) subjects.push(process.env.PR_TITLE);
  report(
    "conventional-commits",
    invalidSubjects(subjects).map((subject) => `not a Conventional Commit: "${subject}"`),
  );
}
