import Link from "next/link";
import { currentActor } from "@/server/auth/current-session";

export default async function HomePage() {
  const signedIn = (await currentActor()) !== null;
  return (
    <main id="main" tabIndex={-1} className="narrow">
      <div className="auth-card">
        <span className="brand-mark brand-mark--lg" aria-hidden="true" />
        <h1>CommentGuard</h1>
        <p className="lede">
          Review seeded comments for one brand page, flag literal word-list matches and record hide
          or allow decisions in this preview.
        </p>
        <p className="notice">Preview only — not connected to Meta.</p>
        <div className="actions">
          {signedIn ? (
            <Link className="button-link" href="/comments">
              Open comments
            </Link>
          ) : (
            <Link className="button-link" href="/login">
              Sign in
            </Link>
          )}
        </div>
        <ul className="feature-list">
          <li>Load a labelled synthetic or client-approved seed fixture.</li>
          <li>Flag comments that contain a word-list entry, ignoring case.</li>
          <li>Hide, allow or record an appeal, each with an audit entry.</li>
        </ul>
      </div>
    </main>
  );
}
