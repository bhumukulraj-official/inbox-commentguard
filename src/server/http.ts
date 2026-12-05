import { type NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import type { Action } from "@/domain/permissions";
import type { Actor } from "@/server/auth/actor";
import { authorize } from "@/server/auth/authorize";
import { writeRateLimiter } from "@/server/auth/rate-limit";
import { SESSION_COOKIE, isValidCsrf, resolveSession } from "@/server/auth/session";
import { recordAudit } from "@/server/audit";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import {
  AppError,
  CsrfError,
  ForbiddenError,
  PayloadTooLargeError,
  RateLimitedError,
  UnauthenticatedError,
  ValidationError,
  toEnvelope,
} from "@/server/errors";
import { logError, logger } from "@/server/log";
import { REQUEST_ID_HEADER, requestIdFrom } from "@/server/request-id";

export const CSRF_HEADER = "x-csrf-token";
export const MAX_BODY_BYTES = 64 * 1024;

export interface RouteContext {
  actor: Actor;
  request: NextRequest;
  requestId: string;
  body: unknown;
  searchParams: URLSearchParams;
}

type Handler = (context: RouteContext) => Promise<unknown>;

export function json(body: unknown, status: number, requestId: string): NextResponse {
  return NextResponse.json(body, { status, headers: { [REQUEST_ID_HEADER]: requestId } });
}

export function errorResponse(error: unknown, requestId: string): NextResponse {
  const { status, body } = toEnvelope(error, requestId);
  if (status >= 500) logError("request failed", error, { requestId });
  return json(body, status, requestId);
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== getEnv().APP_ORIGIN) throw new CsrfError();
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new ValidationError([{ field: "body", message: "Send the request as JSON." }]);
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) throw new PayloadTooLargeError();
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new PayloadTooLargeError();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ValidationError([{ field: "body", message: "The request body is not valid JSON." }]);
  }
}

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  throw new ValidationError(
    parsed.error.issues.slice(0, 50).map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join(".") : "body",
      message: issue.message,
    })),
  );
}

function requestedBusinessId(searchParams: URLSearchParams, body: unknown): string | null {
  const fromQuery = searchParams.get("businessId");
  if (fromQuery !== null) return fromQuery;
  if (body && typeof body === "object" && "businessId" in body) {
    return String((body as { businessId: unknown }).businessId);
  }
  return null;
}

async function auditDenial(
  actor: Actor,
  action: Action | null,
  error: AppError,
  requestId: string,
) {
  try {
    await recordAudit(getDb(), {
      businessId: actor.businessId,
      actor: actor.label,
      action: "access.denied",
      resource: action ?? "session",
      outcome: "denied",
      detail: { code: error.code, requestId },
    });
  } catch (auditError) {
    logError("could not record denied attempt", auditError, { requestId });
  }
}

export function protectedRoute(
  action: Action | null,
  handler: Handler,
  options: { mutation: boolean },
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const requestId = requestIdFrom(request.headers);
    let actor: Actor | null = null;
    try {
      const token = request.cookies.get(SESSION_COOKIE)?.value;
      actor = await resolveSession(token);
      if (!actor) throw new UnauthenticatedError();
      const authenticated = actor;
      if (options.mutation) {
        assertSameOrigin(request);
        if (!isValidCsrf(token ?? "", request.headers.get(CSRF_HEADER))) throw new CsrfError();
        if (!writeRateLimiter.hit(`write:${authenticated.label}`)) {
          throw new RateLimitedError(
            "Too many changes in a short time. Wait a minute and try again.",
          );
        }
      }
      const searchParams = request.nextUrl.searchParams;
      const body = options.mutation ? await readJsonBody(request) : undefined;
      const named = requestedBusinessId(searchParams, body);
      if (named !== null && named !== authenticated.businessId) throw new ForbiddenError();
      if (action) authorize(authenticated, action, { businessId: authenticated.businessId });
      const result = await handler({
        actor: authenticated,
        request,
        requestId,
        body,
        searchParams,
      });
      return result instanceof NextResponse ? result : json(result, 200, requestId);
    } catch (error) {
      if (actor && (error instanceof ForbiddenError || error instanceof CsrfError)) {
        await auditDenial(actor, action, error, requestId);
        logger.warn("access denied", { requestId, code: error.code, action: action ?? "session" });
      }
      return errorResponse(error, requestId);
    }
  };
}
