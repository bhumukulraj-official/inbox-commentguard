import Link from "next/link";
import { SignOutButton } from "./sign-out-button";

const NAV = [
  { href: "/comments", label: "Comments", icon: "M4 5h16v11H9l-5 4V5z" },
  {
    href: "/word-list",
    label: "Word list",
    icon: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  },
  {
    href: "/queue",
    label: "Review queue",
    icon: "M3 13l2.5-8h13L21 13v6H3v-6zm0 0h5l1.5 2.5h5L16 13h5",
  },
  {
    href: "/audit",
    label: "Audit trail",
    icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13v4.5l3 2",
  },
] as const;

export type NavPath = (typeof NAV)[number]["href"];

export function AppHeader({ current, csrfToken }: { current: NavPath; csrfToken: string }) {
  return (
    <header className="app-header">
      <div className="app-header__row">
        <p className="brand">
          <span className="brand-mark" aria-hidden="true" />
          CommentGuard
        </p>
        <nav aria-label="Main">
          <ul>
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={item.href === current ? "page" : undefined}>
                  <svg
                    className="nav-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d={item.icon} />
                  </svg>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="app-header__actions">
          <SignOutButton csrfToken={csrfToken} />
        </div>
      </div>
      <p className="notice" role="note">
        Preview only — not connected to Meta. Nothing here is hidden or removed on any social
        platform.
      </p>
    </header>
  );
}
