import type { NextRequest } from "next/server";
import { login } from "@/server/auth/login";
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "@/server/auth/session";
import { assertSameOrigin, errorResponse, json, readJsonBody } from "@/server/http";
import { requestIdFrom } from "@/server/request-id";

export async function POST(request: NextRequest) {
  const requestId = requestIdFrom(request.headers);
  try {
    assertSameOrigin(request);
    const body = await readJsonBody(request);
    const session = await login(body, request.cookies.get(SESSION_COOKIE)?.value, requestId);
    const response = json({ ok: true }, 200, requestId);
    response.cookies.set(SESSION_COOKIE, session.token, {
      ...SESSION_COOKIE_OPTIONS,
      expires: session.expiresAt,
    });
    return response;
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
