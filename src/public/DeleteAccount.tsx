import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { authMessage, useAuth } from "../data/auth";
import { deleteAccount, signInMethod } from "../data/deleteAccount";
import { configured } from "../data/firebase";
import { AuthShell } from "./AuthShell";

export function DeleteAccount() {
  const { user, loading } = useAuth();
  const [word, setWord] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  // Removing the login signs the person out; don't let that redirect win over the goodbye screen.
  const running = useRef(false);

  if (loading) return <p className="auth" role="status">Loading…</p>;
  if (configured && !user && !running.current) return <Navigate to="/signin" replace />;
  const method = user ? signInMethod(user) : "password";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (word.trim().toUpperCase() !== "DELETE") return setStatus("Type DELETE to confirm.");
    if (method === "password" && !password) return setStatus("Enter your password.");
    if (!user) return setStatus("Accounts aren't connected in this preview, so nothing was deleted.");
    if (!navigator.onLine) return setStatus("You're offline, so nothing was deleted.");
    setStatus("");
    setBusy(true);
    running.current = true;
    try {
      await deleteAccount(user, password);
      location.assign("/signed-out?deleted");
    } catch (error) {
      running.current = false;
      setBusy(false);
      const code = (error as { code?: string }).code ?? "";
      setStatus(
        code === "auth/user-mismatch" ? "That was a different account. Choose the one you're signed in with."
        : code.startsWith("auth/") ? (authMessage(error) || "Cancelled. Nothing was deleted.").replace("Email or password is wrong.", "That password is wrong.")
        : "Deletion didn't finish. Try again to remove what's left.",
      );
    }
  }

  return (
    <AuthShell>
      <h1>Delete your account</h1>
      <p>This permanently erases your accounts, transactions, categories, budgets, goals, recurring entries and login. It can't be undone.</p>
      <p className="muted">Want a copy first? <Link to={user ? "/app/reports" : "/demo/reports"}>Export your transactions</Link>.</p>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="confirm-word">Type DELETE to confirm</label>
          <input id="confirm-word" className="input" autoCapitalize="characters" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} />
        </div>
        {method === "password" ? (
          <div className="field">
            <label htmlFor="confirm-password">Your password</label>
            <input id="confirm-password" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        ) : (
          <p className="muted small">{method} will ask you to sign in once more.</p>
        )}
        <button className="btn wide destroy" disabled={busy}>{busy ? "Deleting… keep this page open" : "Delete my account"}</button>
      </form>
      <p className="auth-status" role="status">{status}</p>
      <Link className="btn secondary wide" to={user ? "/app/settings" : "/demo/settings"}>Keep my account</Link>
    </AuthShell>
  );
}
