export interface ApiFieldError {
  field: string;
  message: string;
}

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; message: string; details: ApiFieldError[] };

export async function sendJson<T>(
  path: string,
  csrfToken: string,
  body: unknown,
  method = "POST",
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: { "content-type": "application/json", "x-csrf-token": csrfToken },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as
      T | { error?: { message?: string; details?: ApiFieldError[] } } | null;
    if (response.ok) return { ok: true, data: payload as T };
    const error = (payload as { error?: { message?: string; details?: ApiFieldError[] } } | null)
      ?.error;
    return {
      ok: false,
      status: response.status,
      message: error?.message ?? "Something went wrong. Try again.",
      details: error?.details ?? [],
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Could not reach the server. Check your connection and try again.",
      details: [],
    };
  }
}
