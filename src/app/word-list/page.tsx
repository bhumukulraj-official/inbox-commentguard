import type { Metadata } from "next";
import Link from "next/link";
import { requirePageSession } from "@/server/auth/current-session";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { getActiveWordList, getWordListVersion, listWordListVersions } from "@/server/word-list";
import { AppHeader } from "../app-header";
import { type PageSearchParams, formatTimestamp, toSearchParams } from "../format";
import { Pager } from "../pager";
import { WordListEditor } from "./word-list-editor";

export const metadata: Metadata = { title: "Word list · CommentGuard" };

export default async function WordListPage({ searchParams }: { searchParams: PageSearchParams }) {
  const { actor, csrfToken } = await requirePageSession();
  const params = await toSearchParams(searchParams);
  const db = getDb();
  const requested = Number(params.get("version"));
  const [active, history, viewed] = await Promise.all([
    getActiveWordList(db, actor),
    listWordListVersions(db, actor, params),
    Number.isInteger(requested) && requested > 0
      ? getWordListVersion(db, actor, requested)
      : Promise.resolve(null),
  ]);

  return (
    <>
      <AppHeader current="/word-list" csrfToken={csrfToken} />
      <main id="main" tabIndex={-1}>
        <h1>Word list</h1>
        <p>
          Comments are flagged when they contain an active entry. Each save creates a new version;
          earlier versions and the flags they produced are kept. Saving does not re-run
          classification.
        </p>

        {actor.role === "moderator" ? (
          <WordListEditor
            csrfToken={csrfToken}
            baseVersion={active?.version ?? null}
            initialEntries={active?.entries ?? []}
            maxEntries={getEnv().WORD_LIST_MAX_ENTRIES}
          />
        ) : null}

        {viewed ? (
          <section aria-labelledby="viewed-heading">
            <h2 id="viewed-heading">
              Version {viewed.version} ({viewed.status}), saved {formatTimestamp(viewed.createdAt)}
            </h2>
            {viewed.entries.length === 0 ? (
              <p>This version had no entries.</p>
            ) : (
              <ul>
                {viewed.entries.map((entry) => (
                  <li key={entry.id}>
                    {entry.value}
                    {entry.active ? "" : " (inactive)"}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        <section aria-labelledby="history-heading">
          <h2 id="history-heading">Version history</h2>
          {history.total === 0 ? (
            <p>No versions saved yet.</p>
          ) : (
            <>
              <div
                className="table-wrap"
                role="region"
                aria-labelledby="versions-caption"
                tabIndex={0}
              >
                <table className="stack-narrow">
                  <caption id="versions-caption">Word-list versions, newest first</caption>
                  <thead>
                    <tr>
                      <th scope="col">Version</th>
                      <th scope="col">Status</th>
                      <th scope="col">Saved</th>
                      <th scope="col">Saved by</th>
                      <th scope="col">Entries (active)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.items.map((item) => (
                      <tr key={item.id}>
                        <td data-label="Version">
                          <Link href={`/word-list?version=${item.version}`}>
                            View version {item.version}
                          </Link>
                        </td>
                        <td data-label="Status">
                          {item.status === "active" ? "Active" : "Superseded"}
                        </td>
                        <td data-label="Saved">
                          <time dateTime={item.createdAt.toISOString()}>
                            {formatTimestamp(item.createdAt)}
                          </time>
                        </td>
                        <td data-label="Saved by">{item.createdBy}</td>
                        <td data-label="Entries (active)">
                          {item.entryCount} ({item.activeCount})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager
                basePath="/word-list"
                page={history.page}
                pageSize={history.pageSize}
                total={history.total}
                label="Version history pages"
              />
            </>
          )}
        </section>
      </main>
    </>
  );
}
