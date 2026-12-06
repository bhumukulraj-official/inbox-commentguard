import type { Metadata } from "next";
import Link from "next/link";
import { requirePageSession } from "@/server/auth/current-session";
import { getDb } from "@/server/db";
import { QUEUE_VIEWS, type QueueView, listModerationQueue } from "@/server/moderation";
import { AppHeader } from "../app-header";
import { type PageSearchParams, describeActor, formatTimestamp, toSearchParams } from "../format";
import { Pager } from "../pager";
import type { QueueItem } from "./moderation-card";
import { QueueList } from "./queue-list";

export const metadata: Metadata = { title: "Review queue · CommentGuard" };

const VIEW_LABELS: Record<QueueView, string> = {
  queued: "Waiting for review",
  decided: "Decided",
  appealed: "Appealed",
};

const EMPTY: Record<QueueView, string> = {
  queued:
    "No flagged comments are waiting for review. Classify comments on the Comments page to fill the queue.",
  decided: "No comments have been hidden or allowed yet.",
  appealed: "No open appeals.",
};

function isView(value: string | null): value is QueueView {
  return value !== null && value in QUEUE_VIEWS;
}

export default async function QueuePage({ searchParams }: { searchParams: PageSearchParams }) {
  const { actor, csrfToken } = await requirePageSession();
  const params = await toSearchParams(searchParams);
  const requested = params.get("view");
  const view: QueueView = isView(requested) ? requested : "queued";
  const { items, total, page, pageSize } = await listModerationQueue(getDb(), actor, view, params);

  const queueItems: QueueItem[] = items.map((item) => ({
    id: item.id,
    authorLabel: item.authorLabel,
    text: item.text,
    postedAt: item.postedAt.toISOString(),
    postedAtLabel: formatTimestamp(item.postedAt),
    status: item.status,
    effective: item.effective,
    classification: item.classification,
    lastDecisionId: item.lastDecisionId,
    openAppealId: item.openAppealId,
    history: item.history.map((event) => ({
      id: event.id,
      kind: event.kind,
      atLabel: formatTimestamp(event.at),
      actor: describeActor(event.actor, actor.label),
      reason: event.reason,
    })),
  }));

  return (
    <>
      <AppHeader current="/queue" csrfToken={csrfToken} />
      <main id="main" tabIndex={-1}>
        <div className="page-head">
          <h1>Review queue</h1>
          <p className="lede">
            Flagged comments wait here for a person to decide whether to hide or allow them.
          </p>
          <p className="notice">
            Preview only: this does not change anything on Meta. Hide and allow decisions are
            recorded here for review and can be reversed.
          </p>
        </div>
        <nav aria-label="Queue views">
          <ul className="tabs">
            {(Object.keys(VIEW_LABELS) as QueueView[]).map((key) => (
              <li key={key}>
                <Link href={`/queue?view=${key}`} aria-current={key === view ? "page" : undefined}>
                  {VIEW_LABELS[key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="section-head">
          <h2>
            {VIEW_LABELS[view]} ({total})
          </h2>
        </div>
        <QueueList
          items={queueItems}
          csrfToken={csrfToken}
          emptyMessage={EMPTY[view]}
          canDecide={actor.role === "moderator"}
        />
        <Pager
          basePath={`/queue?view=${view}`}
          page={page}
          pageSize={pageSize}
          total={total}
          label="Queue pages"
        />
      </main>
    </>
  );
}
