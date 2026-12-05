import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_COOKIE_OPTIONS, deleteSession } from "@/server/auth/session";
import { protectedRoute } from "@/server/http";
import { REQUEST_ID_HEADER } from "@/server/request-id";

export const POST = protectedRoute(
  null,
  async ({ request, requestId }) => {
    await deleteSession(request.cookies.get(SESSION_COOKIE)?.value);
    const response = NextResponse.json(
      { ok: true },
      { headers: { [REQUEST_ID_HEADER]: requestId } },
    );
    response.cookies.set(SESSION_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
    return response;
  },
  { mutation: true },
);
