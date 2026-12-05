import { lstat, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import type { SeedLimits } from "@/domain/seed-fixture";
import { getEnv } from "@/server/env";
import { ValidationError } from "@/server/errors";

export const FIXTURE_DIRECTORY = "fixtures";
// A fixture is {source, fixtureId, comments: [{...}]}: three levels. Anything deeper is not a fixture.
export const MAX_FIXTURE_DEPTH = 8;
const PER_COMMENT_OVERHEAD_BYTES = 1024;
const UTF8_BYTES_PER_CHAR = 4;

function unreadable(message: string): ValidationError {
  return new ValidationError(
    [{ field: "fixture", message }],
    "The seed fixture could not be loaded.",
  );
}

const OUTSIDE = "SEED_FIXTURE_PATH must name a .json file inside the fixtures folder.";

// CG-03: the fixture is a server-side file inside fixtures/, never an upload or a URL.
export function resolveFixturePath(configured: string, root = process.cwd()): string {
  const directory = path.resolve(root, FIXTURE_DIRECTORY);
  const resolved = path.resolve(root, configured);
  if (!resolved.startsWith(directory + path.sep) || !resolved.endsWith(".json")) {
    throw unreadable(OUTSIDE);
  }
  return resolved;
}

export function fixtureByteLimit(limits: SeedLimits): number {
  return (
    limits.maxComments * (limits.maxTextChars * UTF8_BYTES_PER_CHAR + PER_COMMENT_OVERHEAD_BYTES)
  );
}

export function decodeFixtureText(bytes: Buffer): string {
  if (bytes.includes(0x00)) throw unreadable("The fixture file must be UTF-8 text.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw unreadable("The fixture file must be UTF-8 text.");
  }
  return text.startsWith("\uFEFF") ? text.slice(1) : text;
}

// Counted without recursion so a hostile document cannot exhaust the stack before parsing.
export function jsonNestingDepth(text: string): number {
  let depth = 0;
  let deepest = 0;
  let inString = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inString) {
      if (character === "\\") index += 1;
      else if (character === '"') inString = false;
    } else if (character === '"') {
      inString = true;
    } else if (character === "{" || character === "[") {
      depth += 1;
      deepest = Math.max(deepest, depth);
    } else if (character === "}" || character === "]") {
      depth -= 1;
    }
  }
  return deepest;
}

async function containedRealPath(filePath: string, root: string): Promise<string> {
  let real: string;
  let directory: string;
  try {
    [real, directory] = await Promise.all([
      realpath(filePath),
      realpath(path.resolve(root, FIXTURE_DIRECTORY)),
    ]);
  } catch {
    throw unreadable("The configured fixture file was not found. Check SEED_FIXTURE_PATH.");
  }
  if (!real.startsWith(directory + path.sep)) throw unreadable(OUTSIDE);
  return real;
}

export interface ReadFixtureOptions {
  root?: string;
  maxBytes?: number;
}

// The file is only ever read and parsed as JSON data; nothing in it is evaluated.
export async function readSeedFixtureFile(
  configured = getEnv().SEED_FIXTURE_PATH,
  options: ReadFixtureOptions = {},
): Promise<unknown> {
  const root = options.root ?? process.cwd();
  const maxBytes =
    options.maxBytes ??
    fixtureByteLimit({
      maxComments: getEnv().SEED_MAX_COMMENTS,
      maxTextChars: getEnv().SEED_MAX_TEXT_CHARS,
    });

  const real = await containedRealPath(resolveFixturePath(configured, root), root);
  const [link, info] = await Promise.all([lstat(real), stat(real)]);
  if (!link.isFile() || !info.isFile()) throw unreadable("The fixture must be a regular file.");
  if (info.size > maxBytes) {
    throw unreadable(`The fixture file is larger than ${Math.floor(maxBytes / 1024)} KB.`);
  }

  const text = decodeFixtureText(await readFile(real));
  if (jsonNestingDepth(text) > MAX_FIXTURE_DEPTH) {
    throw unreadable("The fixture file is nested too deeply to be a seed fixture.");
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw unreadable("The fixture file is not valid JSON.");
  }
}
