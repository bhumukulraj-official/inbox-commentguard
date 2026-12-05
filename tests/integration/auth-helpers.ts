import { NextRequest } from "next/server";
import { hashPassword } from "@/server/auth/password";
import { createSession, csrfTokenFor } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const ORIGIN = "http://localhost:3000";
export const TEST_PASSWORD = "synthetic-password-123";

export async function createModerator(businessId: string, email = "moderator@example.test") {
  return getDb().moderator.create({
    data: { businessId, email, passwordHash: await hashPassword(TEST_PASSWORD) },
  });
}

export async function signedIn(moderatorId: string) {
  const { token } = await createSession(moderatorId);
  return { token, csrf: csrfTokenFor(token) };
}

export interface RequestOptions {
  method?: string;
  token?: string;
  csrf?: string;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
}

export function apiRequest(path: string, options: RequestOptions = {}): NextRequest {
  const headers = new Headers(options.headers);
  if (options.token) headers.set("cookie", `cg_session=${options.token}`);
  if (options.csrf) headers.set("x-csrf-token", options.csrf);
  let body: string | undefined;
  if (options.rawBody !== undefined) body = options.rawBody;
  else if (options.body !== undefined) {
    body = JSON.stringify(options.body);
    if (!headers.has("content-type")) headers.set("content-type", "application/json");
  }
  return new NextRequest(`${ORIGIN}${path}`, { method: options.method ?? "GET", headers, body });
}

export async function readJson(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

export function errorCode(body: Record<string, unknown>): string | undefined {
  return (body.error as { code?: string } | undefined)?.code;
}
