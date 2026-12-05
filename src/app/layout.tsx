import type { Metadata } from "next";
import "./globals.css";

// The nonce-based CSP (src/proxy.ts) needs every page rendered per request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "CommentGuard",
  description: "Seeded comment-moderation preview. Not connected to any social platform.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
