import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { getEnv } from "@/server/env";
import { ValidationError } from "@/server/errors";

export const FIXTURE_DIRECTORY = "fixtures";
export const MAX_FIXTURE_BYTES = 4 * 1024 * 1024;

function unreadable(message: string): ValidationError {
  return new ValidationError(
    [{ field: "fixture", message }],
    "The seed fixture could not be loaded.",
  );
}

// CG-03: the fixture is a server-side file inside fixtures/, never an upload or a URL.
export function resolveFixturePath(configured: string, root = process.cwd()): string {
  const directory = path.resolve(root, FIXTURE_DIRECTORY);
  const resolved = path.resolve(root, configured);
  if (!resolved.startsWith(directory + path.sep) || !resolved.endsWith(".json")) {
    throw unreadable("SEED_FIXTURE_PATH must name a .json file inside the fixtures folder.");
  }
  return resolved;
}

export async function readSeedFixtureFile(
  configured = getEnv().SEED_FIXTURE_PATH,
): Promise<unknown> {
  const filePath = resolveFixturePath(configured);
  let size: number;
  try {
    size = (await stat(filePath)).size;
  } catch {
    throw unreadable("The configured fixture file was not found. Check SEED_FIXTURE_PATH.");
  }
  if (size > MAX_FIXTURE_BYTES) throw unreadable("The fixture file is larger than 4 MB.");
  const content = await readFile(filePath, "utf8");
  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw unreadable("The fixture file is not valid JSON.");
  }
}
