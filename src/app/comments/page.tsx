import type { Metadata } from "next";
import { requirePageSession } from "@/server/auth/current-session";
import { listComments } from "@/server/comments";
import { getDb } from "@/server/db";
import { AppHeader } from "../app-header";
import {
  type PageSearchParams,
  SOURCE_LABELS,
  STATUS_LABELS,
  formatTimestamp,
  toSearchParams,
} from "../format";
import { HighlightedText, MatchList } from "../highlighted-text";
import { Pager } from "../pager";
import { ClassifyPanel } from "./classify-panel";
import { LoadSeedButton } from "./load-seed-button";

export const metadata: Metadata = { title: "Comments · CommentGuard" };

export default async function CommentsPage({ searchParams }: { searchParams: PageSearchParams }) {
  const { actor, csrfToken } = await requirePageSession();
  const { items, total, page, pageSize } = await listComments(
    getDb(),
    actor,
    await toSearchParams(searchParams),
  );
  const sources = [...new Set(items.map((item) => SOURCE_LABELS[item.source]))];

  return (
    <>
      <AppHeader current="/comments" csrfToken={csrfToken} />
      <main id="main" tabIndex={-1}>
        <h1>Seeded comments</h1>
        <p>
          {total} comment(s) for this brand page
          {sources.length > 0 ? `, from a ${sources.join(" and ")} fixture` : ""}. Comments come
          from a fixture file, not from a social platform.
        </p>
        {actor.role === "moderator" ? <LoadSeedButton csrfToken={csrfToken} /> : null}
        {actor.role === "moderator" && total > 0 ? <ClassifyPanel csrfToken={csrfToken} /> : null}

        {total === 0 ? (
          <section aria-labelledby="empty-heading" className="empty-state">
            <h2 id="empty-heading">No seeded comments yet</h2>
            <p>
              Load the fixture to see comments here. The server reads the JSON file named by{" "}
              <code>SEED_FIXTURE_PATH</code> inside the <code>fixtures</code> folder. It must be
              labelled <code>synthetic</code> or <code>client-approved</code>.
            </p>
          </section>
        ) : (
          <>
            <div
              className="table-wrap"
              role="region"
              aria-labelledby="comments-caption"
              tabIndex={0}
            >
              <table className="stack-narrow">
                <caption id="comments-caption">Seeded comments, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col">Posted</th>
                    <th scope="col">Author</th>
                    <th scope="col">Comment</th>
                    <th scope="col">Flags</th>
                    <th scope="col">Status</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td data-label="Posted">
                        <time dateTime={item.postedAt.toISOString()}>
                          {formatTimestamp(item.postedAt)}
                        </time>
                      </td>
                      <td data-label="Author">{item.authorLabel}</td>
                      <td className="comment-text" data-label="Comment">
                        <HighlightedText
                          text={item.text}
                          matches={item.classification?.matches ?? []}
                        />
                      </td>
                      <td data-label="Flags">
                        {item.classification === null ? (
                          "Not classified"
                        ) : item.classification.matches.length === 0 ? (
                          `No match (list v${item.classification.wordListVersion})`
                        ) : (
                          <>
                            Flagged (list v{item.classification.wordListVersion})
                            <MatchList matches={item.classification.matches} />
                          </>
                        )}
                      </td>
                      <td data-label="Status">{STATUS_LABELS[item.status]}</td>
                      <td data-label="Source">{SOURCE_LABELS[item.source]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              basePath="/comments"
              page={page}
              pageSize={pageSize}
              total={total}
              label="Comment pages"
            />
          </>
        )}
      </main>
    </>
  );
}
