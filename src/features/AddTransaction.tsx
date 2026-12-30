import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { useLedger } from "../data/store";
import type { Transaction } from "../domain/ledger";
import { crossRate, invertRate, transferCost } from "../domain/fees";
import { shortDate } from "../design/ui";
import { parseAmount, decimalsFor, formatMoney, money } from "../domain/money";

const plain = (minor: number, currency: string) => formatMoney(money(minor, currency)).replace(/^[A-Z]{3} /, "");

export function TransactionForm({ editing, onClose, onSave, onDelete }: {
  editing?: Transaction; onClose: () => void; onSave: (t: Transaction) => void; onDelete: (t: Transaction) => void;
}) {
  const { base, today, accounts: all, categories, latestRates } = useLedger();
  // Archived accounts stay selectable only on records that already use them.
  const accounts = all.filter((a) => !a.archived || a.id === editing?.accountId || (editing?.type === "transfer" && a.id === editing.toAccountId));
  const currencyOf = (id: string) => all.find((a) => a.id === id)!.currency;
  const ref = useRef<HTMLDialogElement>(null);
  const [id] = useState(() => editing?.id ?? crypto.randomUUID()); // one id per form: repeat submits are ignored
  const [type, setType] = useState<Transaction["type"]>(editing?.type ?? "expense");
  const [accountId, setAccount] = useState(editing?.accountId ?? accounts[0].id);
  const [toId, setTo] = useState(editing?.type === "transfer" ? editing.toAccountId : (accounts[1] ?? accounts[0]).id);
  const [amount, setAmount] = useState(() => (editing ? plain(editing.amountMinor, currencyOf(editing.accountId)) : ""));
  const [received, setReceived] = useState(() => (editing?.type === "transfer" ? plain(editing.toAmountMinor, currencyOf(editing.toAccountId)) : ""));
  const [category, setCategory] = useState(editing && editing.type !== "transfer" ? editing.category : "");
  const [date, setDate] = useState(editing?.date ?? today);
  const [note, setNote] = useState(editing?.note ?? "");
  const [typedRate, setTypedRate] = useState(editing && editing.type !== "transfer" && editing.rate?.to === base ? editing.rate.value : "");
  // The market rate kept on a transfer is typed with the base currency as the unit paid, where possible.
  const [market, setMarket] = useState(() => {
    if (editing?.type !== "transfer" || !editing.rate) return "";
    return editing.rate.from === base ? invertRate(editing.rate.value).replace(/(\.\d{6})\d+$/, "$1") : editing.rate.value;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => { ref.current?.showModal(); }, []);

  const from = accounts.find((a) => a.id === accountId)!;
  const to = accounts.find((a) => a.id === toId)!;
  const sameCurrency = from.currency === to.currency;
  const options = categories.filter((c) => c.type === type && (!c.archived || c.id === category));
  // Keep an entry's own snapshot; use the latest rate only for today. Otherwise the user may type one.
  const kept = editing && editing.type !== "transfer" && editing.date === date && editing.accountId === accountId && editing.rate?.to === base ? editing.rate : undefined;
  const automatic = kept ?? (date === today ? latestRates.find((r) => r.from === from.currency && r.to === base) : undefined);
  const needsRate = type !== "transfer" && from.currency !== base;
  const cross = type === "transfer" && !sameCurrency;
  const inverted = from.currency === base; // ask "GHS for 1 USD" when sending GHS
  const sameTransfer = editing?.type === "transfer" && editing.date === date && editing.accountId === accountId && editing.toAccountId === toId ? editing.rate : undefined;
  const found = !cross ? null : sameTransfer ?? (date === today ? crossRate(from.currency, to.currency, base, latestRates) : null);
  const typedMarket = /^\d{1,12}(\.\d{1,12})?$/.test(market.trim()) && /[1-9]/.test(market.trim()) ? market.trim() : "";
  const manualMarket = cross && typedMarket
    ? { from: from.currency, to: to.currency, value: inverted ? invertRate(typedMarket) : typedMarket, date, source: "Entered by you" } : null;
  const marketRate = found ?? manualMarket;
  const sentMinor = parseAmount(amount, from.currency);
  const gotMinor = parseAmount(received, to.currency);
  const estimate = marketRate && sentMinor && gotMinor ? transferCost(sentMinor, gotMinor, marketRate) : null;
  const example = (code: string) => (decimalsFor(code) ? `0.${"0".repeat(decimalsFor(code))}` : "0");

  function submit(e: FormEvent) {
    e.preventDefault();
    const minor = parseAmount(amount, from.currency);
    const toMinor = type === "transfer" && !sameCurrency ? parseAmount(received, to.currency) : minor;
    const next: Record<string, string> = {};
    const format = (code: string) => `Enter an amount above zero with up to ${decimalsFor(code)} decimals.`;
    if (!minor) next.amount = format(from.currency);
    if (type === "transfer" && accountId === toId) next.to = "Choose a different destination account.";
    if (type === "transfer" && !sameCurrency && !toMinor) next.received = format(to.currency);
    if (type !== "transfer" && !options.some((c) => c.id === category)) next.category = "Choose a category.";
    if (!date) next.date = "Choose a date.";
    const typed = typedRate.trim();
    if (needsRate && !automatic && typed && !(/^\d{1,12}(\.\d{1,12})?$/.test(typed) && /[1-9]/.test(typed))) next.rate = "Enter a rate above zero, such as 12.80.";
    if (cross && !found && market.trim() && !manualMarket) next.market = "Enter a rate above zero, such as 12.80.";
    setErrors(next);
    if (Object.keys(next).length || !minor || !toMinor) return;
    const common = { id, date, note: note.trim(), accountId, amountMinor: minor, version: editing ? (editing.version ?? 1) + 1 : 1 };
    if (type === "transfer") onSave({ ...common, type, toAccountId: toId, toAmountMinor: toMinor, ...(marketRate && { rate: marketRate }) });
    else {
      const manual = typed ? { from: from.currency, to: base, value: typed, date, source: "Entered by you" } : undefined;
      const rate = needsRate ? automatic ?? manual : undefined;
      onSave({ ...common, type, category, rate });
    }
  }

  const invalid = (key: string) => ({ "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? `${key}-error` : undefined });
  const message = (key: string) => errors[key] && <span className="error" id={`${key}-error`} role="alert">{errors[key]}</span>;
  const accountOptions = accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="add-title">
      <form onSubmit={submit} noValidate>
        <div className="split">
          <h2 id="add-title">{editing ? "Edit transaction" : "Add transaction"}</h2>
          <button type="button" className="btn icon" aria-label="Close" onClick={onClose}><X aria-hidden /></button>
        </div>
        <fieldset className="segmented">
          <legend className="sr-only">Type</legend>
          {(["expense", "income", "transfer"] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="type" checked={type === t} onChange={() => { setType(t); setCategory(""); setErrors({}); }} />
              {t[0].toUpperCase() + t.slice(1)}
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="account">{type === "transfer" ? "From account" : "Account"}</label>
          <select id="account" className="input" value={accountId} onChange={(e) => setAccount(e.target.value)}>{accountOptions}</select>
        </div>
        <div className="field">
          <label htmlFor="amount">Amount in {from.currency}</label>
          <input id="amount" className="input" inputMode="decimal" autoFocus placeholder={example(from.currency)} value={amount} onChange={(e) => setAmount(e.target.value)} {...invalid("amount")} />
          {message("amount")}
        </div>
        {type === "transfer" ? (
          <>
            <div className="field">
              <label htmlFor="to">To account</label>
              <select id="to" className="input" value={toId} onChange={(e) => setTo(e.target.value)} {...invalid("to")}>{accountOptions}</select>
              {message("to")}
            </div>
            {!sameCurrency && (
              <div className="field">
                <label htmlFor="received">Amount received in {to.currency}</label>
                <input id="received" className="input" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} {...invalid("received")} />
                {message("received")}
              </div>
            )}
            {!sameCurrency && !found && (
              <div className="field">
                <label htmlFor="market">Market rate: {inverted ? from.currency : to.currency} for 1 {inverted ? to.currency : from.currency} (optional)</label>
                <input id="market" className="input" inputMode="decimal" value={market} onChange={(e) => setMarket(e.target.value)} {...invalid("market")} />
                {message("market") || <span className="muted small">Add that day's rate to see what the transfer cost.</span>}
              </div>
            )}
            {estimate && (
              <p className="estimate" role="status">
                {estimate.cost === 0 ? "Matches the market rate."
                  : `About ${formatMoney(money(Math.abs(estimate.cost), to.currency))} (${(Math.abs(estimate.tenths) / 10).toFixed(1)}%) ${estimate.cost > 0 ? "less" : "more"} than the market rate.`}
              </p>
            )}
          </>
        ) : (
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)} {...invalid("category")}>
              <option value="">Choose a category</option>
              {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {message("category")}
          </div>
        )}
        <div className="field">
          <label htmlFor="date">Date</label>
          <input id="date" type="date" className="input" max={today} value={date} onChange={(e) => setDate(e.target.value)} {...invalid("date")} />
          {message("date")}
        </div>
        {needsRate && (automatic ? (
          <p className="muted small">1 {from.currency} = {automatic.value} {base}, {automatic.source}, {shortDate(automatic.date)}.</p>
        ) : (
          <div className="field">
            <label htmlFor="rate">Exchange rate: {base} for 1 {from.currency} (optional)</label>
            <input id="rate" className="input" inputMode="decimal" value={typedRate} onChange={(e) => setTypedRate(e.target.value)} {...invalid("rate")} />
            {message("rate") || <span className="muted small">Without it, this entry shows as rate pending and is left out of totals.</span>}
          </div>
        ))}
        <div className="field">
          <label htmlFor="note">Note (optional)</label>
          <input id="note" className="input" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <button className="btn">Save {type}</button>
        {editing && <button type="button" className="btn secondary danger" onClick={() => onDelete(editing)}>Delete</button>}
      </form>
    </dialog>
  );
}
