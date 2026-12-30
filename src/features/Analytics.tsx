import { useState } from "react";
import { useLedger } from "../data/store";
import { periodTotals, savingsRate } from "../domain/ledger";
import { periodRange, periods, monthDays, type PeriodKey } from "../domain/planning";
import { formatMoney, money, decimalsFor } from "../domain/money";
import { Bars3D } from "../design/Bars3D";
import art from "../assets/art-bars.webp";
import { shortDate } from "../design/ui";

export function Analytics() {
  const { transactions, accounts, categories, base, today } = useLedger();
  const [key, setKey] = useState<PeriodKey>("month");
  const range = periodRange(key, today);
  const totals = (from: string, to: string) => periodTotals(transactions, accounts, base, from, to);
  const now = totals(range.from, range.to);
  const before = totals(range.prevFrom, range.prevTo);
  const show = (minor: number) => formatMoney(money(minor, base));
  const delta = (a: number, b: number) => (a === b ? "No change" : `${show(Math.abs(a - b))} ${a > b ? "more" : "less"}`);
  const rate = savingsRate(now.income, now.expense);
  const ids = [...new Set([...now.byCategory.keys(), ...before.byCategory.keys()])]
    .sort((a, b) => (now.byCategory.get(b) ?? 0) - (now.byCategory.get(a) ?? 0));
  const largest = Math.max(1, ...now.byCategory.values());
  const excluded = now.excluded + before.excluded;
  const unit = 10 ** decimalsFor(base);
  const monthly = range.months.map((ym) => ({ ym, ...totals(`${ym}-01`, ym === today.slice(0, 7) ? today : `${ym}-${monthDays(ym)}`) }));

  return (
    <>
      <div className="split">
        <h1>Analytics</h1>
        <select className="input auto" aria-label="Period" value={key} onChange={(e) => setKey(e.target.value as PeriodKey)}>
          {Object.entries(periods).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </div>
      <p className="muted small">{shortDate(range.from)} to {shortDate(range.to)} {range.to.slice(0, 4)}, compared with {shortDate(range.prevFrom)} to {shortDate(range.prevTo)} {range.prevTo.slice(0, 4)}.</p>
      {excluded > 0 && <p className="warning small">{excluded} entry(ies) without a rate are left out.</p>}
      <img className="page-art" src={art} alt="" />
      <section className="flow" aria-label="Totals">
        <dl>
          <div><dt>Income</dt><dd>{show(now.income)}</dd><dd className="meta">{delta(now.income, before.income)}</dd></div>
          <div><dt>Spent</dt><dd>{show(now.expense)}</dd><dd className="meta">{delta(now.expense, before.expense)}</dd></div>
          <div><dt>Kept</dt><dd>{formatMoney(money(now.net, base))}</dd></div>
          <div><dt>Savings rate</dt><dd>{rate === null ? "No income" : `${(rate / 10).toFixed(1)}%`}</dd></div>
        </dl>
      </section>
      <section className="card">
        <h2>Spending by category</h2>
        {ids.length === 0 && <p className="muted">No expenses in either period.</p>}
        <ul className="rows">
          {ids.map((id) => {
            const value = now.byCategory.get(id) ?? 0;
            return (
              <li className="row" key={id}>
                <div className="grow">
                  <div className="split"><span>{categories.find((c) => c.id === id)?.name ?? "Uncategorised"}</span><strong>{show(value)}</strong></div>
                  <div className="bar" aria-hidden><i style={{ width: `${(value * 100) / largest}%` }} /></div>
                  <span className="meta">{now.expense > 0 ? `${Math.round((value * 100) / now.expense)}% of spending. ` : ""}{delta(value, before.byCategory.get(id) ?? 0)} than before</span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {range.months.length > 1 && (
        <section className="card">
          <h2>By month</h2>
          {range.months.length <= 6 && (
            <>
              <div className="legend">
                <span><i style={{ background: "var(--income)" }} />Income ({base})</span>
                <span><i style={{ background: "var(--expense)" }} />Expenses ({base})</span>
              </div>
              <Bars3D unit={unit} format={show} data={monthly.map((m) => ({ name: new Date(`${m.ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }), Income: m.income / unit, Expenses: m.expense / unit }))} />
            </>
          )}
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Monthly totals">
            <table>
              <thead><tr><th scope="col">Month</th><th scope="col">Income</th><th scope="col">Spent</th><th scope="col">Kept</th></tr></thead>
              <tbody>
                {monthly.map((m) => (
                  <tr key={m.ym}>
                    <th scope="row">{new Date(`${m.ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}</th>
                    <td>{show(m.income)}</td><td>{show(m.expense)}</td><td>{formatMoney(money(m.net, base))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
