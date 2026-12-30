import { useState, type FormEvent } from "react";
import { useLedger } from "../data/store";
import type { Goal } from "../domain/ledger";
import { goalStatus, shortfalls } from "../domain/planning";
import { formatMoney, money, parseAmount, decimalsFor } from "../domain/money";
import art from "../assets/art-goal.webp";
import { shortDate } from "../design/ui";
import { Modal } from "../design/Modal";

export function Goals() {
  const { goals, accounts, transactions, today, saveGoal, removeGoal } = useLedger();
  const [form, setForm] = useState<{ editing?: Goal } | null>(null);
  const [name, setName] = useState("");
  const [accountId, setAccount] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const usable = accounts.filter((a) => !a.archived || a.id === form?.editing?.accountId);
  const currencyOf = (id: string) => accounts.find((a) => a.id === id)?.currency ?? "";
  const show = (minor: number, id: string) => formatMoney(money(minor, currencyOf(id)));

  const open = (editing?: Goal) => {
    const account = editing?.accountId ?? accounts.find((a) => !a.archived)?.id ?? "";
    const plain = (minor: number) => show(minor, account).slice(4).replace(/,/g, "");
    setForm({ editing });
    setName(editing?.name ?? "");
    setAccount(account);
    setTarget(editing ? plain(editing.targetMinor) : "");
    setSaved(editing ? plain(editing.savedMinor) : "0");
    setDate(editing?.targetDate ?? "");
    setError("");
  };
  const failed = () => setError("That change wasn't saved. Please try again.");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const currency = currencyOf(accountId);
    const targetMinor = parseAmount(target, currency);
    const savedMinor = /^0*(\.0*)?$/.test(saved.trim()) ? 0 : parseAmount(saved, currency);
    if (!name.trim()) return setError("Enter a name.");
    if (!targetMinor) return setError(`Enter a target above zero with up to ${decimalsFor(currency)} decimals.`);
    if (savedMinor === null) return setError(`Enter the amount set aside with up to ${decimalsFor(currency)} decimals.`);
    setForm(null);
    setError("");
    saveGoal({ id: form?.editing?.id ?? crypto.randomUUID(), name: name.trim(), accountId, targetMinor, savedMinor, targetDate: date || undefined }).catch(failed);
  };

  return (
    <>
      <div className="split"><h1>Savings goals</h1><button className="btn" onClick={() => open()}>Add goal</button></div>
      <p className="muted">A goal marks money already in an account. It is part of your balance, not extra.</p>
      <img className="page-art" src={art} alt="" />
      {error && !form && <p className="error" role="alert">{error}</p>}
      {shortfalls(goals, accounts, transactions).map((s) => (
        <p className="warning" key={s.account.id}>
          Goals in {s.account.name} set aside {show(s.set, s.account.id)}, but it holds {show(s.balance, s.account.id)}.
        </p>
      ))}
      {goals.length === 0 && <div className="card"><p>No goals yet. Add one and set aside money from any account.</p></div>}
      <div className="cols even">
        {goals.map((g) => {
          const s = goalStatus(g, today);
          return (
            <section className="card goal" key={g.id}>
              <div className="card-head">
                <h2>{g.name}</h2>
                <button className="btn quiet" aria-label={`Edit ${g.name}`} onClick={() => open(g)}>Edit</button>
              </div>
              <p className="goal-figure">{show(g.savedMinor, g.accountId)}</p>
              <p className="muted small">of {show(g.targetMinor, g.accountId)} ({s.percent}%) in {accounts.find((a) => a.id === g.accountId)?.name}</p>
              <div className="bar" aria-hidden><i style={{ width: `${Math.min(s.percent, 100)}%` }} /></div>
              <p className={s.overdue ? "warning small" : "small"}>
                {s.remaining === 0 ? "Reached." : `${show(s.remaining, g.accountId)} to go.`}
                {s.overdue && ` Target date ${shortDate(g.targetDate!)} has passed.`}
                {s.monthly !== null && ` About ${show(s.monthly, g.accountId)} a month until ${new Date(`${g.targetDate}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}.`}
              </p>
            </section>
          );
        })}
      </div>
      {form && (
        <Modal title={form.editing ? "Edit goal" : "Add goal"} onClose={() => setForm(null)}>
          <form noValidate onSubmit={submit}>
            <div className="field"><label htmlFor="goal-name">Name</label><input id="goal-name" className="input" maxLength={60} autoFocus value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="field">
              <label htmlFor="goal-account">Kept in</label>
              <select id="goal-account" className="input" value={accountId} disabled={!!form.editing} onChange={(e) => setAccount(e.target.value)}>
                {usable.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="goal-target">Target in {currencyOf(accountId)}</label><input id="goal-target" className="input" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></div>
            <div className="field"><label htmlFor="goal-saved">Set aside so far</label><input id="goal-saved" className="input" inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} /></div>
            <div className="field"><label htmlFor="goal-date">Target date (optional)</label><input id="goal-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            {error && <span className="error" role="alert">{error}</span>}
            <button className="btn">Save goal</button>
            {form.editing && (
              <button type="button" className="btn secondary danger" onClick={() => { setForm(null); removeGoal(form.editing!.id).catch(failed); }}>Remove goal</button>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}
