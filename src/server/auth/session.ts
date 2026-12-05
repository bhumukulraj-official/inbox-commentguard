import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { type Actor, moderatorActor } from "./actor";

export const SESSION_COOKIE = "cg_session";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function createSession(moderatorId: string, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await getDb().session.create({ data: { moderatorId, tokenHash: sha256(token), expiresAt } });
  return { token, expiresAt };
}

export async function resolveSession(
  token: string | undefined,
  now = new Date(),
): Promise<Actor | null> {
  if (!token || token.length > 100) return null;
  const session = await getDb().session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { moderator: { select: { id: true, businessId: true } } },
  });
  if (!session || session.expiresAt <= now) return null;
  return moderatorActor(session.moderator.id, session.moderator.businessId);
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await getDb().session.deleteMany({ where: { tokenHash: sha256(token) } });
}

// CSRF token is derived from the session, so nothing extra is stored and it dies with the session.
export function csrfTokenFor(sessionToken: string): string {
  return createHmac("sha256", getEnv().SESSION_SECRET)
    .update(`csrf:${sha256(sessionToken)}`)
    .digest("hex");
}

export function isValidCsrf(sessionToken: string, provided: string | null): boolean {
  if (!provided) return false;
  const expected = Buffer.from(csrfTokenFor(sessionToken));
  const actual = Buffer.from(provided);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
