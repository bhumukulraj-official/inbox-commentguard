"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { sendJson } from "../client-api";

interface ClassifyResult {
  wordListVersion: number | null;
  processed: number;
  flagged: number;
  unflagged: number;
  skipped: number;
  failed: number;
  reason?: "no_active_entries";
}

function summarise(result: ClassifyResult): string {
  if (result.reason === "no_active_entries") {
    return "The word list has no active entries, so nothing was classified. Add words on the Word list page first.";
  }
  const parts = [
    `Classified ${result.processed} comment(s) with word-list version ${result.wordListVersion}: ${result.flagged} flagged and queued for review, ${result.unflagged} not flagged.`,
    `${result.skipped} skipped (already classified with this version).`,
  ];
  if (result.failed > 0)
    parts.push(`${result.failed} failed and stay unclassified — run again to retry.`);
  return parts.join(" ");
}

export function ClassifyPanel({ csrfToken }: { csrfToken: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function run(rerun: boolean) {
    setPending(true);
    setStatus(null);
    setError(null);
    const result = await sendJson<ClassifyResult>("/api/classify", csrfToken, { rerun });
    setPending(false);
    if (result.ok) {
      setStatus(summarise(result.data));
      router.refresh();
      return;
    }
    setError(result.message);
  }

  return (
    <section aria-labelledby="classify-heading" className="panel">
      <h2 id="classify-heading">Flag literal matches</h2>
      <p className="hint">
        Flags are plain-text matches against the active word list. They can include false positives
        and will miss abuse written with other words. Nothing is hidden automatically.
      </p>
      <div className="actions">
        <button type="button" onClick={() => run(false)} disabled={pending}>
          Classify new comments
        </button>
        <button type="button" className="secondary" onClick={() => run(true)} disabled={pending}>
          Re-run all with current list
        </button>
        {pending ? <span>Classifying…</span> : null}
      </div>
      <p role="status" className="status-text">
        {status}
      </p>
      <p ref={errorRef} tabIndex={-1} role="alert" className="error-text">
        {error}
      </p>
    </section>
  );
}
