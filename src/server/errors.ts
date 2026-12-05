export type ErrorCode =
  | "validation_failed"
  | "unauthenticated"
  | "forbidden"
  | "csrf_failed"
  | "not_found"
  | "stale_version"
  | "invalid_transition"
  | "conflict"
  | "payload_too_large"
  | "rate_limited"
  | "internal_error";

export interface FieldError {
  field: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly details?: FieldError[],
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(details: FieldError[], message = "Some fields need attention.") {
    super("validation_failed", 422, message, details);
  }
}

export class UnauthenticatedError extends AppError {
  constructor() {
    super("unauthenticated", 401, "Sign in to continue.");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do that.") {
    super("forbidden", 403, message);
  }
}

export class CsrfError extends AppError {
  constructor() {
    super("csrf_failed", 403, "The request could not be verified. Refresh the page and try again.");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found.") {
    super("not_found", 404, message);
  }
}

export class StaleVersionError extends AppError {
  constructor(message = "This changed since you loaded it. Refresh and try again.") {
    super("stale_version", 409, message);
  }
}

export class InvalidTransitionError extends AppError {
  constructor(message: string) {
    super("invalid_transition", 409, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super("conflict", 409, message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor() {
    super("payload_too_large", 413, "The request is too large.");
  }
}

export class RateLimitedError extends AppError {
  constructor(message = "Too many attempts. Wait a few minutes and try again.") {
    super("rate_limited", 429, message);
  }
}

export interface ErrorEnvelope {
  error: { code: ErrorCode; message: string; details?: FieldError[]; requestId: string };
}

export function toEnvelope(
  error: unknown,
  requestId: string,
): { status: number; body: ErrorEnvelope } {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
          requestId,
        },
      },
    };
  }
  return {
    status: 500,
    body: { error: { code: "internal_error", message: "Something went wrong.", requestId } },
  };
}
