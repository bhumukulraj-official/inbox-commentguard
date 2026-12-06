"use client";

import { useId, useEffect, useRef, useState } from "react";
import {
  type CommentStatus,
  type ModerationAction,
  type PreviewState,
  applyAction,
} from "@/domain/comment-state";
import type { Match } from "@/domain/matcher";
import { sendJson } from "../client-api";
import { HighlightedText, MatchList } from "../highlighted-text";

export interface QueueItem {
  id: string;
  authorLabel: string;
  text: string;
  postedAt: string;
  postedAtLabel: string;
  status: CommentStatus;
  effective: PreviewState | null;
  classification: {
    id: string;
    wordListVersion: number;
    status: "flagged" | "unflagged";
    matches: Match[];
  } | null;
  lastDecisionId: string | null;
  openAppealId: string | null;
  history: Array<{
    id: string;
    kind: string;
    atLabel: string;
    actor: string;
    reason: string | null;
  }>;
}

const ACTIONS: Array<{ action: ModerationAction; label: string; style: string }> = [
  { action: "hide", label: "Hide in preview", style: "danger" },
  { action: "allow", label: "Allow", style: "" },
  { action: "unhide", label: "Unhide (allow)", style: "" },
  { action: "appeal", label: "Record appeal", style: "secondary" },
  { action: "uphold", label: "Uphold appeal (keep hidden)", style: "danger" },
  { action: "overturn", label: "Overturn appeal (allow)", style: "" },
];

const DONE: Record<ModerationAction, string> = {
  hide: "Hidden in this preview.",
  allow: "Allowed in this preview.",
  unhide: "Unhidden in this preview; the comment is now allowed.",
  appeal: "Appeal recorded. The comment stays hidden until the appeal is resolved.",
  uphold: "Appeal upheld; the comment stays hidden in this preview.",
  overturn: "Appeal overturned; the comment is now allowed in this preview.",
};

const HISTORY_LABELS: Record<string, string> = {
  hide: "Hidden",
  allow: "Allowed",
  unhide: "Unhidden",
  appeal: "Appeal recorded",
};

export function stateLabel(status: CommentStatus, effective: PreviewState | null): string {
  if (status === "queued") return "Waiting for review";
  if (status === "appealed") return "Appealed — hidden while under review";
  if (effective === "hidden") return "Hidden in preview";
  if (effective === "allowed") return "Allowed in preview";
  return "Not reviewed";
}

function stateTone(status: CommentStatus, effective: PreviewState | null): string {
  if (status === "queued") return "waiting";
  if (status === "appealed") return "appealed";
  return effective ?? "none";
}

interface Props {
  item: QueueItem;
  csrfToken: string;
  onDone: (message: string) => void;
}

export function ModerationCard({ item, csrfToken, onDone }: Props) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; stale: boolean } | null>(null);
  const key = useRef<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const state = {
    status: item.status,
    effective: item.effective,
    latestClassification: item.classification?.status ?? null,
    openAppeal: item.openAppealId !== null,
  };
  const available = ACTIONS.filter(({ action }) => applyAction(state, action).ok);

  async function act(action: ModerationAction) {
    if (!item.classification) return;
    setPending(true);
    setError(null);
    key.current ??= crypto.randomUUID();
    const common = {
      commentId: item.id,
      classificationId: item.classification.id,
      lastDecisionId: item.lastDecisionId,
      reason: reason.trim() === "" ? undefined : reason,
      idempotencyKey: key.current,
    };
    const result =
      action === "hide" || action === "allow" || action === "unhide"
        ? await sendJson("/api/decisions", csrfToken, { ...common, action })
        : action === "appeal"
          ? await sendJson("/api/appeals", csrfToken, { ...common, action: "record" })
          : await sendJson("/api/appeals", csrfToken, {
              ...common,
              action,
              appealId: item.openAppealId,
            });
    setPending(false);
    if (result.ok) {
      key.current = null;
      setReason("");
      onDone(`${item.authorLabel}: ${DONE[action]} Nothing was changed on Meta.`);
      return;
    }
    const fieldMessage = result.details.find((detail) => detail.field === "reason")?.message;
    setError({
      message: fieldMessage ? `${result.message} ${fieldMessage}` : result.message,
      stale: result.status === 409,
    });
  }

  return (
    <article className="card" aria-labelledby={`${id}-heading`}>
      <div className="card__head">
        <div className="card__who">
          <span className="avatar" aria-hidden="true">
            {Array.from(item.authorLabel.trim())[0] ?? "?"}
          </span>
          <h3 id={`${id}-heading`}>
            {item.authorLabel}
            <span className="visually-hidden"> · </span>
            <time dateTime={item.postedAt}>{item.postedAtLabel}</time>
          </h3>
        </div>
        <p className={`state badge badge--${stateTone(item.status, item.effective)}`}>
          <span className="visually-hidden">State: </span>
          {stateLabel(item.status, item.effective)}
        </p>
      </div>
      <p className="comment-text">
        <HighlightedText text={item.text} matches={item.classification?.matches ?? []} />
      </p>
      {item.classification ? (
        <div className="card__flags">
          {item.classification.status === "flagged"
            ? `Flagged by word list version ${item.classification.wordListVersion}:`
            : `No match in word list version ${item.classification.wordListVersion}.`}
          <MatchList matches={item.classification.matches} />
        </div>
      ) : null}

      {available.length > 0 ? (
        <div className="decision-controls">
          <div className="field">
            <label htmlFor={`${id}-reason`}>
              Reason (required to hide, record an appeal or resolve one)
            </label>
            <textarea
              id={`${id}-reason`}
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                key.current = null;
              }}
            />
          </div>
          <div className="actions">
            {available.map(({ action, label, style }) => (
              <button
                key={action}
                id={`${id}-${action}`}
                aria-labelledby={`${id}-${action} ${id}-heading`}
                type="button"
                className={style || undefined}
                disabled={pending}
                onClick={() => act(action)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div ref={errorRef} tabIndex={-1} role="alert" className="error-summary" hidden={!error}>
        {error ? (
          <>
            <p>{error.message}</p>
            {error.stale ? (
              <button type="button" className="secondary" onClick={() => window.location.reload()}>
                Refresh this page
              </button>
            ) : null}
          </>
        ) : null}
      </div>

      {item.history.length > 0 ? (
        <details>
          <summary>History ({item.history.length})</summary>
          <ol>
            {item.history.map((event) => (
              <li key={event.id}>
                {HISTORY_LABELS[event.kind] ?? event.kind} by {event.actor} on {event.atLabel}
                {event.reason ? (
                  <>
                    {" "}
                    — reason: <q>{event.reason}</q>
                  </>
                ) : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </article>
  );
}
