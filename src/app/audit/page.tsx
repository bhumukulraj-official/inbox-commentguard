import type { Metadata } from "next";
import { listAuditEntries } from "@/server/audit";
import { requirePageSession } from "@/server/auth/current-session";
import { getDb } from "@/server/db";
import { AppHeader } from "../app-header";
import {
  ACTION_LABELS,
  type PageSearchParams,
  describeActor,
  describeDetail,
  describeResource,
  formatTimestamp,
  toSearchParams,
} from "../format";
import { Pager } from "../pager";

export const metadata: Metadata = { title: "Audit trail · CommentGuard" };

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
                      <td data-label="Actor" title={entry.actor}>
                        {describeActor(entry.actor, actor.label)}
                      </td>
                      <td data-label="Action">
                        <span className="audit-action">
                          {ACTION_LABELS[entry.action] ?? entry.action}
                        </span>
                        <code className="code-tag">{entry.action}</code>
                      </td>
                      <td className="comment-text" data-label="Resource" title={entry.resource}>
                        {describeResource(entry.resource, actor.label)}
                      </td>
                      <td data-label="Outcome">
                        <span className={`badge badge--${entry.outcome}`}>{entry.outcome}</span>
                      </td>
                      <td className="comment-text" data-label="Details">
                        <ul className="detail-list">
                          {describeDetail(entry.detail).map(({ key, value }) => (
                            <li key={key}>
                              <span className="detail-key">{key}:</span> {value}
                            </li>
                          ))}
                        </ul>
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
