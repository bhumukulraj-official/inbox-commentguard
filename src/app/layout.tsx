import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CommentGuard",
  description: "Seeded comment-moderation preview. Not connected to any social platform.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
