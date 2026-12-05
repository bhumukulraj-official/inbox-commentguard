import { pathToFileURL } from "node:url";
import { baseRef, git, report } from "./git";

const PROTECTED: RegExp[] = [
  /^AGENTS\.md$/,
  /^\.cursor\/rules\//,
  /^\.github\/workflows\//,
  /^package-lock\.json$/,
  /^eslint\.config\.[cm]?js$/,
  /^\.prettierrc(\.json)?$/,
  /^\.prettierignore$/,
  /^tsconfig.*\.json$/,
  /^prisma\/migrations\//,
];

const TRAILER = /^Protected-Change: \S.*$/m;

export function protectedChanges(changedFiles: string[]): string[] {
  return changedFiles.filter((file) => PROTECTED.some((pattern) => pattern.test(file)));
}

export function checkProtected(
  changedFiles: string[],
  commitMessages: string[],
  prLabels: string[],
): string[] {
  const touched = protectedChanges(changedFiles);
  if (touched.length === 0) return [];
  const approved =
    prLabels.includes("protected-change") ||
    commitMessages.some((message) => TRAILER.test(message));
  if (approved) return [];
  return touched.map(
    (file) =>
      `${file} is protected: add a "Protected-Change: <reason>" commit trailer or the protected-change label`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const base = git(["merge-base", baseRef(), "HEAD"]).trim();
  const changed = git(["diff", "--name-only", `${base}...HEAD`])
    .split("\n")
    .filter(Boolean);
  const messages = git(["log", "--format=%B%x00", `${base}..HEAD`]).split("\0");
  const labels = (process.env.PR_LABELS ?? "").split(",").map((label) => label.trim());
  report("protected-files", checkProtected(changed, messages, labels));
}
