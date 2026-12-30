import { useState, type FormEvent } from "react";
import { useLedger } from "../data/store";
import { periodTotals, type Budget } from "../domain/ledger";
import { budgetRows, monthDays } from "../domain/planning";
import { formatMoney, money, parseAmount, decimalsFor } from "../domain/money";
import { BudgetProgress } from "../design/ui";
import { Modal } from "../design/Modal";

export function Budgets() {
  const { budgets, categories, transactions, accounts, base, today, saveBudget, removeBudget } = useLedger();
  const [form, setForm] = useState<{ editing?: Budget } | null>(null);
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState("");
  const [error, setError] = useState("");
  const ym = today.slice(0, 7);
  const month = periodTotals(transactions, accounts, base, `${ym}-01`, today);
  const { rows, stale } = budgetRows(budgets, month.byCategory, month.expense, base);
  const nameOf = (id: string) => (id === "total" ? "All spending" : categories.find((c) => c.id === id)?.name ?? "Uncategorised");
  const free = [{ id: "total", name: "All spending" }, ...categories.filter((c) => c.type === "expense" && !c.archived)]
    .filter((c) => !budgets.some((b) => b.category === c.id));

  const open = (editing?: Budget) => {
    setForm({ editing });
    setCategory(editing?.category ?? "");
    setLimit(editing && editing.currency === base ? formatMoney(money(editing.limitMinor, base)).slice(4).replace(/,/g, "") : "");
    setError("");
  };
  const failed = () => setError("That change wasn't saved. Please try again.");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const limitMinor = parseAmount(limit, base);
    if (!category) return setError("Choose what to limit.");
    if (!limitMinor) return setError(`Enter an amount above zero with up to ${decimalsFor(base)} decimals.`);
    setForm(null);
    setError("");
    saveBudget({ category, limitMinor, currency: base }).catch(failed);
  };
  const month_ = new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <div className="split"><h1>Budgets</h1><button className="btn" onClick={() => open()} disabled={!free.length}>Add budget</button></div>
      <p className="muted">Limits repeat every month. Showing {month_}; the line marks today.</p>
      {error && !form && <p className="error" role="alert">{error}</p>}
      {month.excluded > 0 && <p className="warning small">{month.excluded} entry(ies) without a rate are not counted against these budgets.</p>}
      {rows.length === 0 && <div className="card"><p>No budgets yet. Add a limit for a category, or one for all spending.</p></div>}
      {rows.length > 0 && (
        <ul className="rows card">
          {rows.map((b) => (
            <div className="with-action" key={b.category}>
              <BudgetProgress name={nameOf(b.category)} spent={b.spent} limit={b.limitMinor} currency={base} pace={+today.slice(8) / monthDays(ym)} />
              <button className="btn quiet" aria-label={`Edit ${nameOf(b.category)} budget`} onClick={() => open(b)}>Edit</button>
            </div>
          ))}
        </ul>
      )}
      {stale.length > 0 && (
        <section className="card">
          <h2>Set in another currency</h2>
          <p className="muted small">Your base currency changed. These are not converted for you; enter each limit again in {base}.</p>
          <ul className="rows">
            {stale.map((b) => (
              <li className="row" key={b.category}>
                <span className="grow"><strong>{nameOf(b.category)}</strong><span className="meta">{formatMoney(money(b.limitMinor, b.currency))} a month</span></span>
                <button className="btn quiet" aria-label={`Edit ${nameOf(b.category)} budget`} onClick={() => open(b)}>Edit</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {form && (
        <Modal title={form.editing ? "Edit budget" : "Add budget"} onClose={() => setForm(null)}>
          <form noValidate onSubmit={submit}>
            <div className="field">
              <label htmlFor="budget-category">Limit for</label>
              <select id="budget-category" className="input" value={category} disabled={!!form.editing} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Choose</option>
                {(form.editing ? [{ id: form.editing.category, name: nameOf(form.editing.category) }] : free).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="budget-limit">Monthly limit in {base}</label>
              <input id="budget-limit" className="input" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} />
              {error && <span className="error" role="alert">{error}</span>}
            </div>
            <button className="btn">Save budget</button>
            {form.editing && (
              <button type="button" className="btn secondary danger" onClick={() => { setForm(null); removeBudget(form.editing!.category).catch(failed); }}>Remove budget</button>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}
