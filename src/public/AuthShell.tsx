/** Layout shared by the sign-in and signed-out screens. Must not import Firebase. */
import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import art from "../assets/hero-art.webp";
import { Brand, ThemeToggle } from "../design/ui";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <header className="auth-side on-heat">
        <div className="split"><Brand /><ThemeToggle /></div>
        <img className="auth-art" src={art} alt="" />
        <p className="auth-pitch">Your money, in every currency you use.</p>
      </header>
      <div className="auth-sheet">
        <div className="auth-card">{children}</div>
      </div>
    </main>
  );
}

export function SignedOut() {
  const [query] = useSearchParams();
  const sample = query.has("sample");
  if (query.has("deleted")) {
    return (
      <AuthShell>
        <h1>Your account is deleted</h1>
        <p className="muted">Your records and login have been removed.</p>
        <Link className="btn wide" to="/">Back to home</Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      <h1>{sample ? "You've left the sample" : "You're signed out"}</h1>
      <p className="muted">{sample ? "Nothing from the sample was saved." : "Your records stay in your account. On a shared device, also sign out of Google or GitHub if you used one."}</p>
      <Link className="btn wide" to={sample ? "/signup" : "/signin"}>{sample ? "Create an account" : "Sign in again"}</Link>
      <Link className="btn secondary wide" to="/">Back to home</Link>
    </AuthShell>
  );
}
