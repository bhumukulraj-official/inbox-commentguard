import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Actor } from "./actor";
import { SESSION_COOKIE, csrfTokenFor, resolveSession } from "./session";

export interface PageSession {
  actor: Actor;
  csrfToken: string;
}

export async function requirePageSession(): Promise<PageSession> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const actor = await resolveSession(token);
  if (!actor || !token) redirect("/login");
  return { actor, csrfToken: csrfTokenFor(token) };
}

export async function currentActor(): Promise<Actor | null> {
  return resolveSession((await cookies()).get(SESSION_COOKIE)?.value);
}
