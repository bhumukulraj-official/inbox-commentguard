import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentActor } from "@/server/auth/current-session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · CommentGuard" };

export default async function LoginPage() {
  if (await currentActor()) redirect("/comments");
  return (
    <main id="main" tabIndex={-1} className="narrow">
      <h1>Sign in to CommentGuard</h1>
      <p className="notice">Preview only — not connected to Meta.</p>
      <LoginForm />
    </main>
  );
}
