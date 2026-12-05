import { describe, expect, it } from "vitest";
import {
  ConflictError,
  CsrfError,
  ForbiddenError,
  NotFoundError,
  PayloadTooLargeError,
  RateLimitedError,
  StaleVersionError,
  UnauthenticatedError,
  ValidationError,
  toEnvelope,
} from "@/server/errors";

describe("error envelope", () => {
  it.each([
    [new ValidationError([{ field: "text", message: "Too long." }]), 422, "validation_failed"],
    [new UnauthenticatedError(), 401, "unauthenticated"],
    [new ForbiddenError(), 403, "forbidden"],
    [new CsrfError(), 403, "csrf_failed"],
    [new NotFoundError(), 404, "not_found"],
    [new StaleVersionError(), 409, "stale_version"],
    [new ConflictError("Already used."), 409, "conflict"],
    [new PayloadTooLargeError(), 413, "payload_too_large"],
    [new RateLimitedError(), 429, "rate_limited"],
  ])("maps %s to its documented status", (error, status, code) => {
    const envelope = toEnvelope(error, "req-1");
    expect(envelope.status).toBe(status);
    expect(envelope.body.error.code).toBe(code);
    expect(envelope.body.error.requestId).toBe("req-1");
  });

  it("keeps field details on validation errors", () => {
    const envelope = toEnvelope(
      new ValidationError([{ field: "text", message: "Too long." }]),
      "req-1",
    );
    expect(envelope.body.error.details).toEqual([{ field: "text", message: "Too long." }]);
  });

  it("hides unknown errors behind a generic 500 without the original message or stack", () => {
    const envelope = toEnvelope(
      new Error('relation "Comment" violates constraint near SELECT *'),
      "req-1",
    );
    expect(envelope.status).toBe(500);
    expect(JSON.stringify(envelope.body)).not.toContain("SELECT");
    expect(JSON.stringify(envelope.body)).not.toContain("at ");
    expect(envelope.body.error).toEqual({
      code: "internal_error",
      message: "Something went wrong.",
      requestId: "req-1",
    });
  });
});
