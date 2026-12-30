import { useState, type FormEvent } from "react";
import { useLedger } from "../data/store";
import { frequencies, nextDate, type Recurring } from "../domain/recurring";
import { decimalsFor, formatMoney, money, parseAmount } from "../domain/money";
import { Modal } from "../design/Modal";
import { shortDate } from "../design/ui";
import { DueList } from "./Due";

export function RecurringPage() {
  const { recurring, accounts } = useLedger();
  const [form, setForm] = useState<{ editing?: Recurring } | null>(null);
  const [error, setError] = useState("");
  const failed = () => setError("That change wasn't saved. Please try again.");
  const sorted = [...recurring].sort((a, b) => Number(!!a.paused) - Number(!!b.paused) || nextDate(a).localeCompare(nextDate(b)));
  return (
    <>
      <div className="split"><h1>Recurring</h1><button className="btn" onClick={() => setForm({})} disabled={!accounts.some((a) => !a.archived)}>Add recurring</button></div>
      <p className="muted">Rent, salary, subscriptions. Set each one once. It waits for you to confirm when it's due, so nothing is recorded by itself.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <DueList />
      {sorted.length === 0 ? (
        <div className="card"><p>Nothing repeats yet.</p></div>
      ) : (
        <ul className="rows card">
          {sorted.map((r) => {
            const account = accounts.find((a) => a.id === r.accountId);
            return (
              <li className="row" key={r.id}>
                <span className="grow">
                  <strong>{r.note}</strong>
                  <span className="meta">{frequencies[r.every]}, {r.paused ? "paused" : `next ${shortDate(nextDate(r))} ${nextDate(r).slice(0, 4)}`}</span>
                </span>
                {account && <strong>{r.type === "income" ? "+" : "−"}{formatMoney(money(r.amountMinor, account.currency))}</strong>}
                <button className="btn quiet" aria-label={`Edit ${r.note}`} onClick={() => { setError(""); setForm({ editing: r }); }}>Edit</button>
              </li>
            );
          })}
        </ul>
      )}
      {form && <RecurringForm editing={form.editing} onClose={() => setForm(null)} onFail={failed} />}
    </>
  );
}

function RecurringForm({ editing, onClose, onFail }: { editing?: Recurring; onClose: () => void; onFail: () => void }) {
  const { accounts, categories, today, saveRecurring, removeRecurring } = useLedger();
  const usable = accounts.filter((a) => !a.archived || a.id === editing?.accountId);
  const [id] = useState(() => editing?.id ?? crypto.randomUUID());
  const [type, setType] = useState<Recurring["type"]>(editing?.type ?? "expense");
  const [note, setNote] = useState(editing?.note ?? "");
  const [accountId, setAccount] = useState(editing?.accountId ?? usable[0].id);
  const currency = accounts.find((a) => a.id === accountId)!.currency;
  const [amount, setAmount] = useState(() => (editing ? formatMoney(money(editing.amountMinor, currency)).slice(4).replace(/,/g, "") : ""));
  const [category, setCategory] = useState(editing?.category ?? "");
  const [every, setEvery] = useState<Recurring["every"]>(editing?.every ?? "month");
  const [date, setDate] = useState(editing ? nextDate(editing) : today);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const options = categories.filter((c) => c.type === type && (!c.archived || c.id === category));
  const message = (key: string) => errors[key] && <span className="error" role="alert">{errors[key]}</span>;

  function submit(e: FormEvent) {
    e.preventDefault();
    const amountMinor = parseAmount(amount, currency);
    const next: Record<string, string> = {};
    if (!note.trim()) next.note = "Give it a name, such as Rent.";
    if (!amountMinor) next.amount = `Enter an amount above zero with up to ${decimalsFor(currency)} decimals.`;
    if (!options.some((c) => c.id === category)) next.category = "Choose a category.";
    if (!date) next.date = "Choose a date.";
    setErrors(next);
    if (Object.keys(next).length || !amountMinor) return;
    // An untouched schedule keeps its start, so month-end dates don't drift.
    const same = editing && editing.every === every && nextDate(editing) === date;
    onClose();
    saveRecurring({ id, type, accountId, category, amountMinor, note: note.trim(), every, start: same ? editing.start : date, count: same ? editing.count : 0, paused: editing?.paused }).catch(onFail);
  }

  return (
    <Modal title={editing ? "Edit recurring" : "Add recurring"} onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <fieldset className="segmented">
          <legend className="sr-only">Type</legend>
          {(["expense", "income"] as const).map((t) => (
            <label key={t}>
              <input type="radio" name="kind" checked={type === t} onChange={() => { setType(t); setCategory(""); }} />
              {t[0].toUpperCase() + t.slice(1)}
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="rec-note">Name</label>
          <input id="rec-note" className="input" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
          {message("note")}
        </div>
        <div className="field">
          <label htmlFor="rec-account">Account</label>
          <select id="rec-account" className="input" value={accountId} onChange={(e) => setAccount(e.target.value)}>
            {usable.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rec-amount">Amount in {currency}</label>
          <input id="rec-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {message("amount")}
        </div>
        <div className="field">
          <label htmlFor="rec-category">Category</label>
          <select id="rec-category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Choose a category</option>
            {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {message("category")}
        </div>
        <div className="field">
          <label htmlFor="rec-every">Repeats</label>
          <select id="rec-every" className="input" value={every} onChange={(e) => setEvery(e.target.value as Recurring["every"])}>
            {Object.entries(frequencies).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="rec-date">Next date</label>
          <input id="rec-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          {message("date")}
        </div>
        <button className="btn">Save</button>
        {editing && (
          <>
            <button type="button" className="btn secondary" onClick={() => { onClose(); saveRecurring({ ...editing, paused: !editing.paused }).catch(onFail); }}>{editing.paused ? "Resume" : "Pause"}</button>
            <button type="button" className="btn secondary danger" onClick={() => { onClose(); removeRecurring(editing.id).catch(onFail); }}>Delete (keeps past entries)</button>
          </>
        )}
      </form>
    </Modal>
  );
}
