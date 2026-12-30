import { useState } from "react";
import type { Account } from "../domain/ledger";
import { decimalsFor, formatMoney, parseAmount } from "../domain/money";
import { CurrencySelect } from "../design/currency";

const toText = (minor: number, currency: string) =>
  formatMoney({ minor, currency }).replace(/^−?[A-Z]{3} /, "");

/** Used by onboarding and the Accounts page. */
export function AccountForm({ initial, defaultCurrency, action, onSubmit }: {
  initial?: Account; defaultCurrency: string; action: string;
  onSubmit: (a: Omit<Account, "id">) => void | Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<Account["kind"]>(initial?.kind ?? "Cash");
  const [currency, setCurrency] = useState(initial?.currency ?? defaultCurrency);
  const [opening, setOpening] = useState(initial ? toText(Math.abs(initial.openingMinor), initial.currency) : "0");
  const [owed, setOwed] = useState((initial?.openingMinor ?? 0) < 0);
  const [error, setError] = useState("");

  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      const minor = currency ? parseAmount(opening, currency) : null;
      if (!name.trim()) return setError("Give the account a name.");
      if (!currency) return setError("Choose a currency.");
      if (minor === null) return setError(`Enter the opening balance with up to ${decimalsFor(currency)} decimals.`);
      setError("");
      void onSubmit({ name: name.trim(), kind, currency, openingMinor: owed ? -minor : minor, archived: initial?.archived });
    }}>
      <div className="field">
        <label htmlFor="acc-name">Account name</label>
        <input id="acc-name" className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="acc-kind">Type</label>
        <select id="acc-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as Account["kind"])}>
          <option>Cash</option><option>Bank</option><option>Mobile money</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="acc-currency">Currency</label>
        <CurrencySelect id="acc-currency" value={currency} onChange={setCurrency} disabled={!!initial} />
        {initial && <span className="muted small">An account's currency can't change.</span>}
      </div>
      <div className="field">
        <label htmlFor="acc-opening">Opening balance</label>
        <input id="acc-opening" className="input" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} />
        <label className="check"><input type="checkbox" checked={owed} onChange={(e) => setOwed(e.target.checked)} /> This account is overdrawn</label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn">{action}</button>
    </form>
  );
}
