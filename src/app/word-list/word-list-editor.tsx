"use client";

import { useRouter } from "next/navigation";
import { useId, useEffect, useRef, useState } from "react";
import { type ApiFieldError, sendJson } from "../client-api";

interface Row {
  key: string;
  value: string;
  active: boolean;
}

interface SaveResult {
  version: number;
  entryCount: number;
  activeCount: number;
}

interface Props {
  csrfToken: string;
  baseVersion: number | null;
  initialEntries: Array<{ value: string; active: boolean }>;
  maxEntries: number;
}

let rowCounter = 0;
function newRow(value: string, active: boolean): Row {
  rowCounter += 1;
  return { key: `row-${rowCounter}`, value, active };
}

export function WordListEditor({ csrfToken, baseVersion, initialEntries, maxEntries }: Props) {
  const router = useRouter();
  const formId = useId();
  const [rows, setRows] = useState<Row[]>(() =>
    initialEntries.map((entry) => newRow(entry.value, entry.active)),
  );
  const [version, setVersion] = useState(baseVersion);
  const [draft, setDraft] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; stale: boolean } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ApiFieldError[]>([]);
  const idempotencyKey = useRef<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const draftRef = useRef<HTMLInputElement>(null);

  function change(next: Row[]) {
    setRows(next);
    setDirty(true);
    setStatus(null);
    idempotencyKey.current = null;
  }

  function addEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim().length === 0) return;
    change([...rows, newRow(draft, true)]);
    setDraft("");
    draftRef.current?.focus();
  }

  function fieldError(index: number): string | undefined {
    return fieldErrors.find((item) => item.field === `entries.${index}.value`)?.message;
  }

  async function save() {
    setPending(true);
    setStatus(null);
    setError(null);
    setFieldErrors([]);
    idempotencyKey.current ??= crypto.randomUUID();
    const result = await sendJson<SaveResult>("/api/word-list", csrfToken, {
      baseVersion: version,
      idempotencyKey: idempotencyKey.current,
      entries: rows.map(({ value, active }) => ({ value, active })),
    });
    setPending(false);
    if (result.ok) {
      setVersion(result.data.version);
      setRows(rows.map((row) => ({ ...row, value: row.value.trim() })));
      setDirty(false);
      idempotencyKey.current = null;
      setStatus(
        `Saved version ${result.data.version} with ${result.data.activeCount} active of ${result.data.entryCount} entries. Classification was not re-run.`,
      );
      router.refresh();
      return;
    }
    setError({ message: result.message, stale: result.status === 409 });
    setFieldErrors(result.details);
  }

  const listErrors = fieldErrors.filter((item) => !/^entries\.\d+\.value$/.test(item.field));

  return (
    <section aria-labelledby={`${formId}-heading`} className="panel">
      <h2 id={`${formId}-heading`}>
        {version === null ? "No saved word list yet" : `Current version: ${version}`}
      </h2>

      <div ref={errorRef} tabIndex={-1} role="alert" className="error-summary" hidden={!error}>
        {error ? (
          <>
            <p>{error.message}</p>
            {listErrors.length > 0 ? (
              <ul>
                {listErrors.map((item, index) => (
                  <li key={`${item.field}-${index}`}>{item.message}</li>
                ))}
              </ul>
            ) : null}
            {error.stale ? (
              <button type="button" className="secondary" onClick={() => window.location.reload()}>
                Reload the latest list (unsaved changes are discarded)
              </button>
            ) : null}
          </>
        ) : null}
      </div>

      <form onSubmit={addEntry} className="inline-form">
        <div className="field">
          <label htmlFor={`${formId}-draft`}>New entry (word or phrase)</label>
          <input
            id={`${formId}-draft`}
            ref={draftRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={100}
            autoComplete="off"
          />
        </div>
        <button type="submit" className="secondary" disabled={rows.length >= maxEntries}>
          Add entry
        </button>
      </form>
      <p className="hint">
        Entries match as plain text, ignoring case. No wildcards, stems or synonyms. Up to{" "}
        {maxEntries} entries of up to 100 characters.
      </p>

      {rows.length === 0 ? (
        <p className="empty-state">
          The list is empty. Add an entry above. Classification flags nothing until the list has
          active entries.
        </p>
      ) : (
        <ul className="entry-list" aria-label="Word-list entries">
          {rows.map((row, index) => {
            const message = fieldError(index);
            const inputId = `${formId}-entry-${row.key}`;
            return (
              <li key={row.key}>
                <div className="field">
                  <label htmlFor={inputId}>Entry {index + 1}</label>
                  <input
                    id={inputId}
                    value={row.value}
                    maxLength={100}
                    autoComplete="off"
                    aria-invalid={message ? true : undefined}
                    aria-describedby={message ? `${inputId}-error` : undefined}
                    onChange={(event) =>
                      change(
                        rows.map((item) =>
                          item.key === row.key ? { ...item, value: event.target.value } : item,
                        ),
                      )
                    }
                  />
                  {message ? (
                    <span id={`${inputId}-error`} className="error-text">
                      {message}
                    </span>
                  ) : null}
                </div>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={row.active}
                    onChange={(event) =>
                      change(
                        rows.map((item) =>
                          item.key === row.key ? { ...item, active: event.target.checked } : item,
                        ),
                      )
                    }
                  />
                  Active
                </label>
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Remove entry ${index + 1}`}
                  onClick={() => change(rows.filter((item) => item.key !== row.key))}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="actions">
        <button type="button" onClick={save} disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save as new version"}
        </button>
        {dirty ? <span>You have unsaved changes.</span> : null}
      </div>
      <p role="status" className="status-text">
        {status}
      </p>
    </section>
  );
}
