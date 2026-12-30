import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { siGithub, siGoogle } from "simple-icons";
import { authMessage, resetPassword, signIn, signInWith, signUp, useAuth, type Provider } from "../data/auth";
import { configured } from "../data/firebase";
import { AuthShell } from "./AuthShell";

const copy = {
  signup: { title: "Create your account", lead: "Free, and no bank login needed.", action: "Create account" },
  signin: { title: "Welcome back", lead: "Sign in to your ledger.", action: "Sign in" },
  reset: { title: "Reset your password", lead: "We'll email you a link to choose a new one.", action: "Send reset link" },
};

const providers = [
  { id: "google", name: "Google", path: siGoogle.path },
  { id: "github", name: "GitHub", path: siGithub.path },
] as const;

const NOT_CONNECTED = "Accounts aren't connected in this preview, so nothing was sent.";

export function Auth({ mode }: { mode: keyof typeof copy }) {
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  if (user) return <Navigate to="/app" replace />;

  async function run(action: () => Promise<unknown>) {
    if (!configured) return setStatus(NOT_CONNECTED);
    setStatus("");
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setStatus(authMessage(error));
    }
    setBusy(false);
  }

  // The popup must open directly from the click, or browsers block it.
  const social = (id: Provider) => run(() => signInWith(id));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password") ?? "");
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "Enter an email address, such as name@example.com.";
    if (mode === "signup" && password.length < 8) next.password = "Use at least 8 characters.";
    if (mode === "signin" && !password) next.password = "Enter your password.";
    setErrors(next);
    setStatus("");
    if (Object.keys(next).length) return;
    run(async () => {
      if (mode === "signup") await signUp(email, password);
      else if (mode === "signin") await signIn(email, password);
      else {
        await resetPassword(email);
        setStatus("If an account exists for that address, a reset link is on its way.");
      }
    });
  }

  return (
    <AuthShell>
      {mode !== "reset" && (
        <nav className="segmented" aria-label="Account">
          <Link to="/signin" replace aria-current={mode === "signin" ? "page" : undefined}>Sign in</Link>
          <Link to="/signup" replace aria-current={mode === "signup" ? "page" : undefined}>Sign up</Link>
        </nav>
      )}
      <div>
        <h1>{copy[mode].title}</h1>
        <p className="muted">{copy[mode].lead}</p>
      </div>
      {!configured && <p className="auth-note">Preview only: accounts aren't connected. <Link to="/demo">Explore the sample</Link></p>}
      {mode !== "reset" && (
        <>
          <div className="social">
            {providers.map((p) => (
              <button key={p.id} type="button" className="btn secondary" disabled={busy} onClick={() => social(p.id)}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden><path d={p.path} /></svg>
                Continue with {p.name}
              </button>
            ))}
          </div>
          <p className="divider"><span>or use email</span></p>
        </>
      )}
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-wrap">
            <Mail aria-hidden size={18} />
            <input id="email" name="email" type="email" inputMode="email" autoCapitalize="none" autoComplete="email" placeholder="name@example.com" className="input" aria-invalid={!!errors.email} aria-describedby="email-error" />
          </div>
          <span id="email-error" className="error" role="alert">{errors.email}</span>
        </div>
        {mode !== "reset" && (
          <div className="field">
            <div className="split">
              <label htmlFor="password">Password</label>
              {mode === "signin" && <Link className="forgot" to="/reset-password">Forgot password?</Link>}
            </div>
            <div className="input-wrap">
              <Lock aria-hidden size={18} />
              <input id="password" name="password" type={show ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={mode === "signup" ? "At least 8 characters" : "Your password"} className="input" aria-invalid={!!errors.password} aria-describedby="password-error" />
              <button type="button" className="btn icon" aria-label="Show password" aria-pressed={show} onClick={() => setShow(!show)}>
                {show ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
              </button>
            </div>
            <span id="password-error" className="error" role="alert">{errors.password}</span>
          </div>
        )}
        <button className="btn wide" disabled={busy}>{busy ? "Please wait…" : copy[mode].action}</button>
      </form>
      <p className="auth-status" role="status">{status}</p>
      {mode === "signup" && <p className="legal muted">Read the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy notice</Link>.</p>}
      {mode === "reset" && <Link className="btn secondary wide" to="/signin">Back to sign in</Link>}
    </AuthShell>
  );
}
