import { type Action, isAllowed } from "@/domain/permissions";
import { ForbiddenError, UnauthenticatedError } from "@/server/errors";
import type { Actor } from "./actor";

export function authorize(
  actor: Actor | null,
  action: Action,
  resource: { businessId: string },
): Actor {
  if (!actor) throw new UnauthenticatedError();
  if (actor.businessId !== resource.businessId) throw new ForbiddenError();
  if (!isAllowed(actor.role, action)) throw new ForbiddenError();
  return actor;
}
