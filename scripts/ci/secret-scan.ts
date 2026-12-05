import { pathToFileURL } from "node:url";
import { readText, report, trackedFiles } from "./git";

const EXCLUDED_PREFIXES = ["tests/fixtures/planted/", "node_modules/"];
const EXCLUDED_FILES = new Set(["package-lock.json"]);

const PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: "private key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: "Slack token", pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Meta access token", pattern: /\bEAA[A-Za-z0-9]{30,}\b/ },
];

const CONNECTION_STRING = /postgres(?:ql)?:\/\/[^:\s/]+:([^@\s]+)@/g;
const FAKE_MARKER = /fake|test|example|not-real|placeholder/i;

export function findSecrets(text: string): string[] {
  const found = PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
  for (const match of text.matchAll(CONNECTION_STRING)) {
    const password = match[1] ?? "";
    if (!FAKE_MARKER.test(password) && !password.startsWith("$")) {
      found.push("database URL with a real-looking password");
    }
  }
  return found;
}

export function scanFiles(files: string[]): string[] {
  const problems: string[] = [];
  for (const file of files) {
    if (EXCLUDED_FILES.has(file) || EXCLUDED_PREFIXES.some((prefix) => file.startsWith(prefix))) {
      continue;
    }
    const text = readText(file);
    if (text === null) continue;
    for (const kind of findSecrets(text)) problems.push(`${file}: possible ${kind}`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  report("secret-scan", scanFiles(trackedFiles()));
}
