import { useState } from "react";
import { completeOnboarding } from "../data/firestore";
import { logOut } from "../data/auth";
import { Brand, ThemeToggle } from "../design/ui";
import { CurrencySelect } from "../design/currency";
import { AccountForm } from "./AccountForm";

export function Onboarding({ uid }: { uid: string }) {
  const [base, setBase] = useState("");
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");

  return (
    <main className="auth">
      <div className="split"><Brand /><ThemeToggle /></div>
      <p className="muted small">Step {step} of 2</p>
      {step === 1 ? (
        <>
          <h1>Choose your base currency</h1>
          <p>Totals are shown in this currency. Each account keeps its own, and you can change this later.</p>
          <div className="field">
            <label htmlFor="base">Base currency</label>
            <CurrencySelect id="base" value={base} onChange={setBase} />
          </div>
          <button className="btn" disabled={!base} onClick={() => setStep(2)}>Continue</button>
          <button className="btn quiet" onClick={() => void logOut()}>Sign out</button>
        </>
      ) : (
        <>
          <h1>Add your first account</h1>
          <p>We'll also add starter categories, which you can edit.</p>
          <AccountForm defaultCurrency={base} action="Finish setup" onSubmit={async (account) => {
            setError("");
            try { await completeOnboarding(uid, base, account); }
            catch { setError("Setup wasn't saved. Please try again."); }
          }} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn quiet" onClick={() => setStep(1)}>Back</button>
        </>
      )}
    </main>
  );
}
