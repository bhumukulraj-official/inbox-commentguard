import Link from "next/link";
import { currentActor } from "@/server/auth/current-session";

export default async function HomePage() {
  const signedIn = (await currentActor()) !== null;
  return (
    <main id="main" tabIndex={-1} className="narrow">
      <h1>CommentGuard</h1>
      <p>Preview only — not connected to Meta.</p>
      <p>
        Review seeded comments for one brand page, flag literal word-list matches and record hide or
        allow decisions in this preview.
      </p>
      <p>
        {signedIn ? (
          <Link href="/comments">Open comments</Link>
        ) : (
          <Link href="/login">Sign in</Link>
        )}
      </p>
    </main>
  );
}
