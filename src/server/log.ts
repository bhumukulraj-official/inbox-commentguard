type Level = "debug" | "info" | "warn" | "error";

const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

// Comment text, author labels, matched text, reasons and credentials must never reach logs (02-STANDARDS §S1).
const SENSITIVE_KEYS = new Set([
  "text",
  "authorlabel",
  "matches",
  "entry",
  "entries",
  "value",
  "reason",
  "email",
  "password",
  "passwordhash",
  "token",
  "cookie",
  "setcookie",
  "authorization",
  "sessionsecret",
  "databaseurl",
]);

export const REDACTED = "[redacted]";

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 8) return REDACTED;
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) {
      const normalised = key.toLowerCase().replace(/[^a-z]/g, "");
      result[key] = SENSITIVE_KEYS.has(normalised) ? REDACTED : redact(inner, depth + 1);
    }
    return result;
  }
  return value;
}

type Sink = (line: string) => void;

let sink: Sink = (line) => process.stdout.write(`${line}\n`);

export function setLogSink(next: Sink): Sink {
  const previous = sink;
  sink = next;
  return previous;
}

function threshold(): number {
  const configured = process.env.LOG_LEVEL as Level | undefined;
  return LEVELS[configured ?? "info"] ?? LEVELS.info;
}

function write(level: Level, message: string, fields: Record<string, unknown> = {}): void {
  if (LEVELS[level] < threshold()) return;
  const entry = { level, time: new Date().toISOString(), message, ...(redact(fields) as object) };
  sink(JSON.stringify(entry));
}

export const logger = {
  debug: (message: string, fields?: Record<string, unknown>) => write("debug", message, fields),
  info: (message: string, fields?: Record<string, unknown>) => write("info", message, fields),
  warn: (message: string, fields?: Record<string, unknown>) => write("warn", message, fields),
  error: (message: string, fields?: Record<string, unknown>) => write("error", message, fields),
};

// Error messages from the database driver can quote values, so only the error class is logged.
export function logError(
  message: string,
  error: unknown,
  fields: Record<string, unknown> = {},
): void {
  const errorName = error instanceof Error ? error.name : typeof error;
  const code =
    error && typeof error === "object" && "code" in error ? String(error.code) : undefined;
  write("error", message, { ...fields, errorName, ...(code ? { errorCode: code } : {}) });
}
