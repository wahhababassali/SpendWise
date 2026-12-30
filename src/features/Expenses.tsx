import { useState } from "react";
import { Link } from "react-router-dom";
import { useLedger } from "../data/store";
import { periodTotals } from "../domain/ledger";
import { periodRange, type PeriodKey } from "../domain/planning";
import { formatMoney, money } from "../domain/money";
import { Bubbles, iconFor, percent, topSlices, type Slice } from "../design/Bubbles";
import { TransactionRow } from "./TransactionRow";
import { newestFirst } from "./Dashboard";

const choices: [PeriodKey, string][] = [["month", "This month"], ["last", "Last month"], ["quarter", "3 months"]];

/** The decimals step back so the whole amount reads first. */
function Big({ text }: { text: string }) {
  const [whole, cents] = text.split(/(?=\.\d+$)/);
  return <>{whole}{cents && <span className="cents">{cents}</span>}</>;
}

export function Expenses() {
  const { transactions, accounts, categories, base, today, root } = useLedger();
  const [key, setKey] = useState<PeriodKey>("month");
  const [chosen, setChosen] = useState<string>();
  const range = periodRange(key, today);
  const totals = periodTotals(transactions, accounts, base, range.from, range.to);
  const show = (minor: number) => formatMoney(money(minor, base));
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? "Uncategorised";
  const all: Slice[] = [...totals.byCategory].map(([id, value]) => ({ id, name: nameOf(id), value })).sort((a, b) => b.value - a.value);
  const slices = topSlices(all);
  const selected = all.find((s) => s.id === chosen) ?? slices.find((s) => s.id === chosen) ?? all[0];
  const inRange = transactions.filter((t) => t.type === "expense" && t.date >= range.from && t.date <= range.to);
  const small = new Set(all.slice(5).map((s) => s.id));
  const matching = (id: string) => newestFirst(inRange.filter((t) => t.type === "expense" && (id === "rest" ? small.has(t.category) : t.category === id)));
  const pair = selected ? [selected, ...all.filter((s) => s.id !== selected.id && !(selected.id === "rest" && small.has(s.id)))].slice(0, 2) : [];

  return (
    <>
      <h1>Expenses</h1>
      <fieldset className="segmented periods">
        <legend className="sr-only">Period</legend>
        {choices.map(([value, label]) => (
          <label key={value}><input type="radio" name="expense-period" checked={key === value} onChange={() => { setKey(value); setChosen(undefined); }} />{label}</label>
        ))}
      </fieldset>
      {totals.excluded > 0 && <p className="warning small">{totals.excluded} entry(ies) without a rate are left out.</p>}
      {!selected ? (
        <div className="card"><p>No expenses in this period. Use Add to record one.</p></div>
      ) : (
        <div className="expense-layout">
          <div className="expense-stage on-heat">
            <Bubbles key={key} slices={slices} total={totals.expense} selected={selected.id} onSelect={setChosen}
              label={(s) => `${s.name}, ${show(s.value)}, ${percent(s.value, totals.expense)} of spending`} />
            <section className="sheet" aria-label="Expense summary">
              <div className="card-head">
                <h2>Expenses</h2>
                <Link className="btn quiet" to={`${root}/transactions`}>View all</Link>
              </div>
              <p className="sheet-total"><Big text={show(totals.expense)} /></p>
              <p className="sheet-pick" role="status">
                <strong>{selected.name}</strong> is {selected.id === all[0].id ? "your biggest cost" : percent(selected.value, totals.expense) + " of spending"}.
              </p>
              <div className="mini-cards">
                {pair.map((s) => {
                  const Icon = iconFor(s.name);
                  return (
                    <button key={s.id} type="button" className={`mini${s.id === selected.id ? " picked" : ""}`} onClick={() => setChosen(s.id)}>
                      <span className="split"><span>{s.name}</span><Icon aria-hidden size={18} /></span>
                      <strong><Big text={show(s.value)} /></strong>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
          <div className="expense-side">
            <ul className="expense-cards" aria-label="All expense categories">
              {all.map((s, i) => {
                const Icon = iconFor(s.name);
                const count = matching(s.id).length;
                return (
                  <li key={s.id}>
                    <button type="button" className={`expense-card${s.id === selected.id ? " picked" : ""}`} aria-pressed={s.id === selected.id} onClick={() => setChosen(s.id)}>
                      <span className={`orb${i === 0 ? " gold" : ""}`}><Icon aria-hidden size={22} /></span>
                      <span className="name">{s.name}</span>
                      <strong><Big text={show(s.value)} /></strong>
                      <span className="meta">{percent(s.value, totals.expense)}, {count} {count === 1 ? "entry" : "entries"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <section className="card">
              <h2>{selected.name} entries</h2>
              <ul className="rows">{matching(selected.id).slice(0, 6).map((t) => <TransactionRow key={t.id} t={t} />)}</ul>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
