import type { Metadata } from "next";
import { listAuditEntries } from "@/server/audit";
import { requirePageSession } from "@/server/auth/current-session";
import { getDb } from "@/server/db";
import { AppHeader } from "../app-header";
import { type PageSearchParams, formatTimestamp, toSearchParams } from "../format";
import { Pager } from "../pager";

export const metadata: Metadata = { title: "Audit trail · CommentGuard" };

function describeDetail(detail: unknown): string {
  if (!detail || typeof detail !== "object") return "";
  return Object.entries(detail as Record<string, unknown>)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(", ");
}

export default async function AuditPage({ searchParams }: { searchParams: PageSearchParams }) {
  const { actor, csrfToken } = await requirePageSession();
  const { items, total, page, pageSize } = await listAuditEntries(
    getDb(),
    actor,
    await toSearchParams(searchParams),
  );

  return (
    <>
      <AppHeader current="/audit" csrfToken={csrfToken} />
      <main id="main" tabIndex={-1}>
        <div className="page-head">
          <h1>Audit trail</h1>
          <p className="lede">
            Every sign-in, seed load, word-list save, classification, decision and appeal is
            recorded here. Entries cannot be changed or deleted. They hold IDs and counts, not
            comment text or reasons.
          </p>
        </div>
        {total === 0 ? (
          <p className="empty-state">No audit entries yet.</p>
        ) : (
          <>
            <div className="table-wrap" role="region" aria-labelledby="audit-caption" tabIndex={0}>
              <table className="stack-narrow">
                <caption id="audit-caption">Audit entries, newest first ({total})</caption>
                <thead>
                  <tr>
                    <th scope="col">When</th>
                    <th scope="col">Actor</th>
                    <th scope="col">Action</th>
                    <th scope="col">Resource</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((entry) => (
                    <tr key={entry.id}>
                      <td data-label="When">
                        <time dateTime={entry.createdAt.toISOString()}>
                          {formatTimestamp(entry.createdAt)}
                        </time>
                      </td>
                      <td data-label="Actor">{entry.actor}</td>
                      <td data-label="Action">{entry.action}</td>
                      <td className="comment-text" data-label="Resource">
                        {entry.resource}
                      </td>
                      <td data-label="Outcome">
                        <span className={`badge badge--${entry.outcome}`}>{entry.outcome}</span>
                      </td>
                      <td className="comment-text" data-label="Details">
                        {describeDetail(entry.detail)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              basePath="/audit"
              page={page}
              pageSize={pageSize}
              total={total}
              label="Audit pages"
            />
          </>
        )}
      </main>
    </>
  );
}
