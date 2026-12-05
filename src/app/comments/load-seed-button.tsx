"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type ApiFieldError, sendJson } from "../client-api";

interface SeedResult {
  created: number;
  existing: number;
}

export function LoadSeedButton({ csrfToken }: { csrfToken: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; details: ApiFieldError[] } | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function loadSeed() {
    setPending(true);
    setStatus(null);
    setError(null);
    const result = await sendJson<SeedResult>("/api/seed", csrfToken, {});
    setPending(false);
    if (result.ok) {
      setStatus(
        `Loaded ${result.data.created} new comment(s); ${result.data.existing} were already loaded and left unchanged.`,
      );
      router.refresh();
      return;
    }
    setError({ message: result.message, details: result.details });
  }

  return (
    <div className="seed-loader">
      <button type="button" onClick={loadSeed} disabled={pending}>
        {pending ? "Loading fixture…" : "Load seed fixture"}
      </button>
      <p role="status" className="status-text">
        {status}
      </p>
      <div ref={errorRef} tabIndex={-1} role="alert" className="error-summary" hidden={!error}>
        {error ? (
          <>
            <p>{error.message}</p>
            {error.details.length > 0 ? (
              <ul>
                {error.details.map((detail, index) => (
                  <li key={`${detail.field}-${index}`}>
                    <code>{detail.field}</code>: {detail.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
