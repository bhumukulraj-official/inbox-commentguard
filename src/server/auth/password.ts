import { hash, verify } from "@node-rs/argon2";

// OWASP Password Storage baseline for Argon2id (the library default algorithm): 19 MiB, 2 passes, 1 lane.
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

let dummyHash: Promise<string> | undefined;

export async function verifyPassword(
  passwordHash: string | null,
  password: string,
): Promise<boolean> {
  // Verify against a throwaway hash when the account is unknown so timing does not reveal which emails exist.
  dummyHash ??= hashPassword("unknown-account-placeholder");
  const target = passwordHash ?? (await dummyHash);
  const matches = await verify(target, password);
  return passwordHash !== null && matches;
}

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
