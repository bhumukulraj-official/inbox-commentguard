import Link from "next/link";
import { SignOutButton } from "./sign-out-button";

const NAV = [
  { href: "/comments", label: "Comments" },
  { href: "/word-list", label: "Word list" },
  { href: "/queue", label: "Review queue" },
  { href: "/audit", label: "Audit trail" },
] as const;

export type NavPath = (typeof NAV)[number]["href"];

export function AppHeader({ current, csrfToken }: { current: NavPath; csrfToken: string }) {
  return (
    <header className="app-header">
      <div className="app-header__row">
        <p className="brand">CommentGuard</p>
        <nav aria-label="Main">
          <ul>
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={item.href === current ? "page" : undefined}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <SignOutButton csrfToken={csrfToken} />
      </div>
      <p className="notice" role="note">
        Preview only — not connected to Meta. Nothing here is hidden or removed on any social
        platform.
      </p>
    </header>
  );
}
