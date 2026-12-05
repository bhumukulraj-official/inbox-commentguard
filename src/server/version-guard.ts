import { StaleVersionError } from "@/server/errors";

// CG-F4-F: a decision names the versions it was based on; any mismatch changes nothing.
export function assertCurrentVersion<T>(expected: T, actual: T, message?: string): void {
  if (expected !== actual) throw new StaleVersionError(message);
}
