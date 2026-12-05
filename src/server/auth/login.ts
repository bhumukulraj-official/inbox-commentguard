import { z } from "zod";
import { recordAudit } from "@/server/audit";
import { getDb } from "@/server/db";
import { AppError, RateLimitedError, ValidationError } from "@/server/errors";
import { logger } from "@/server/log";
import { PASSWORD_MAX_LENGTH, verifyPassword } from "./password";
import { type RateLimiter, loginRateLimiter } from "./rate-limit";
import { createSession, deleteSession } from "./session";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect.";

export async function login(
  input: unknown,
  previousToken: string | undefined,
  requestId: string,
  limiter: RateLimiter = loginRateLimiter,
) {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError([{ field: "email", message: "Enter your email and password." }]);
  }
  const { email, password } = parsed.data;
  if (!limiter.hit(`login:${email}`)) {
    logger.warn("login rate limited", { requestId });
    throw new RateLimitedError();
  }

  const moderator = await getDb().moderator.findUnique({ where: { email } });
  const valid = await verifyPassword(moderator?.passwordHash ?? null, password);
  if (!moderator || !valid) {
    logger.warn("login failed", { requestId });
    if (moderator) {
      await recordAudit(getDb(), {
        businessId: moderator.businessId,
        actor: "anonymous",
        action: "auth.login",
        resource: `moderator:${moderator.id}`,
        outcome: "failed",
        detail: { requestId },
      });
    }
    throw new AppError("unauthenticated", 401, INVALID_CREDENTIALS_MESSAGE);
  }

  limiter.reset(`login:${email}`);
  // Rotate: the session presented with the login request (if any) is discarded.
  await deleteSession(previousToken);
  const session = await createSession(moderator.id);
  await recordAudit(getDb(), {
    businessId: moderator.businessId,
    actor: `moderator:${moderator.id}`,
    action: "auth.login",
    resource: `moderator:${moderator.id}`,
    outcome: "success",
    detail: { requestId },
  });
  return session;
}
