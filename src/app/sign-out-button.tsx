"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendJson } from "./client-api";

export function SignOutButton({ csrfToken }: { csrfToken: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await sendJson("/api/auth/logout", csrfToken, {});
    router.replace("/login");
    router.refresh();
  }

  return (
    <button type="button" className="secondary" onClick={signOut} disabled={pending}>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
