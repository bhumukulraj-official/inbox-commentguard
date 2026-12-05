export interface RateLimiter {
  hit(key: string): boolean;
  reset(key: string): void;
}

// Single-instance pilot (one moderator, one process), so an in-memory fixed window is enough.
export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const now = options.now ?? Date.now;
  const windows = new Map<string, { count: number; startedAt: number }>();
  return {
    hit(key) {
      const current = windows.get(key);
      const time = now();
      if (!current || time - current.startedAt >= options.windowMs) {
        windows.set(key, { count: 1, startedAt: time });
        return true;
      }
      current.count += 1;
      return current.count <= options.limit;
    },
    reset(key) {
      windows.delete(key);
    },
  };
}

export const LOGIN_ATTEMPT_LIMIT = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export const loginRateLimiter = createRateLimiter({
  limit: LOGIN_ATTEMPT_LIMIT,
  windowMs: LOGIN_WINDOW_MS,
});

// §S1 abuse limits: one moderator working by hand stays far below this.
export const WRITE_LIMIT = 120;
export const WRITE_WINDOW_MS = 60 * 1000;

export const writeRateLimiter = createRateLimiter({
  limit: WRITE_LIMIT,
  windowMs: WRITE_WINDOW_MS,
});
