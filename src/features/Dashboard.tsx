import { Insights } from "./Insights";
import { DueList } from "./Due";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLedger } from "../data/store";
import { netWorth, periodTotals, savingsRate } from "../domain/ledger";
import { budgetRows } from "../domain/planning";
import { decimalsFor, formatMoney, money } from "../domain/money";
import { Amount, BudgetProgress, shortDate } from "../design/ui";
import { Bars3D } from "../design/Bars3D";
import { Bubbles, percent, topSlices } from "../design/Bubbles";
import { TransactionRow } from "./TransactionRow";

const monthName = (ym: string, month: "short" | "long" = "short") =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month, timeZone: "UTC" });
/** "YYYY-MM" for the month `back` months before the given date. */
const monthBefore = (date: string, back: number) =>
  new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1 - back, 1)).toISOString().slice(0, 7);

export const newestFirst = <T extends { date: string }>(list: T[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));

export function Dashboard() {
  const { transactions, accounts, categories, budgets, latestRates, rateNote, today, root, base: BASE } = useLedger();
  const base = (minor: number) => formatMoney(money(minor, BASE));
  const nameOf = (id: string) => (id === "total" ? "All spending" : categories.find((c) => c.id === id)?.name ?? "Uncategorised");
  const thisMonth = today.slice(0, 7);
  const lastMonth = monthBefore(today, 1);
  const day = +today.slice(8);
  const lastDay = Math.min(day, new Date(Date.UTC(+thisMonth.slice(0, 4), +thisMonth.slice(5) - 1, 0)).getUTCDate());
  const daysInMonth = new Date(Date.UTC(+thisMonth.slice(0, 4), +thisMonth.slice(5), 0)).getUTCDate();
  const range = `1–${day} ${monthName(thisMonth)}`;
  const [asTable, setAsTable] = useState(false);
  const worth = netWorth(accounts, transactions, BASE, latestRates);
  const month = periodTotals(transactions, accounts, BASE, `${thisMonth}-01`, today);
  const before = periodTotals(transactions, accounts, BASE, `${lastMonth}-01`, `${lastMonth}-${String(lastDay).padStart(2, "0")}`);
  const rate = savingsRate(month.income, month.expense);
  const unit = 10 ** decimalsFor(BASE);
  const flow = [5, 4, 3, 2, 1, 0].map((back) => {
    const ym = monthBefore(today, back);
    const p = periodTotals(transactions, accounts, BASE, `${ym}-01`, back ? `${ym}-31` : today);
    // Division here only positions bars; the figures shown are formatted from integers.
    return { name: monthName(ym), income: p.income, expense: p.expense, Income: p.income / unit, Expenses: p.expense / unit };
  });
  const slices = topSlices([...month.byCategory].map(([id, value]) => ({ id, name: nameOf(id), value })));
  const navigate = useNavigate();
  const { rows: spending } = budgetRows(budgets, month.byCategory, month.expense, BASE);
  const change = (now: number, then: number) =>
    now === then ? "same as" : `${base(Math.abs(now - then))} ${now > then ? "more" : "less"} than`;

  return (
    <>
      <h1>Dashboard</h1>
      <DueList />
      <Link className="week-link" to={`${root}/weekly`}><span><strong>Your weekly summary</strong><span className="small muted">What you spent, what changed, what's due</span></span><span aria-hidden="true">→</span></Link>

      <Insights />

      <div className="overview">
      <section className="balance" aria-labelledby="balance-title">
        <h2 id="balance-title">Total balance</h2>
        <p className="figure">{formatMoney(worth.total)}</p>
        <p className="small muted">
          Includes {accounts.length - worth.excluded.length} of {accounts.length} accounts
          {latestRates.length > 0 && `, converted at ${latestRates[0].source === "Illustrative rate" ? "the illustrative rate" : "rates"} of ${shortDate(latestRates[0].date)}`}.
        </p>
        {worth.excluded.length > 0 && <p className="small">{worth.excluded.length} foreign-currency account(s) left out of the total: {rateNote ?? "no exchange rate yet."}</p>}
        <div className="share" aria-hidden>
          {worth.rows.map((r) => <i key={r.account.id} style={{ flexGrow: Math.max(r.converted?.minor ?? 0, 0), flexBasis: 0 }} />)}
        </div>
        <ul className="holdings" aria-label="Balance by account">
          {worth.rows.map((r, i) => (
            <li key={r.account.id}>
              <span className="meta"><span className={`dot d${Math.min(i, 3)}`} aria-hidden />{r.account.name}</span>
              <strong>{formatMoney(r.balance)}</strong>
              <span className="meta">
                {r.account.currency === BASE ? r.account.kind : r.converted && r.rate ? `≈ ${formatMoney(r.converted)} at ${r.rate.value}` : "Rate pending"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flow" aria-label="This month so far">
        <dl>
          <div><dt>Income, {range}</dt><dd>{base(month.income)}</dd></div>
          <div><dt><span className="swatch" style={{ background: "var(--expense)" }} aria-hidden /><Link to={`${root}/expenses`}>Spent</Link></dt><dd>{base(month.expense)}</dd></div>
          <div><dt><span className="swatch" style={{ background: "var(--income)" }} aria-hidden />Kept</dt><dd className={month.net < 0 ? "negative" : "positive"}>{formatMoney(money(month.net, BASE))}</dd></div>
          <div><dt>Savings rate</dt><dd>{rate === null ? "No income yet" : `${(rate / 10).toFixed(1)}%`}</dd></div>
        </dl>
        {month.income > 0 && month.net >= 0 && (
          <div className="split-bar" aria-hidden>
            <i className="spent" style={{ flex: `${month.expense} 1 0` }} />
            <i className="kept" style={{ flex: `${month.net} 1 0` }} />
          </div>
        )}
        <p className="muted small" style={{ marginTop: 8 }}>
          Spending is {change(month.expense, before.expense)} in 1–{lastDay} {monthName(lastMonth, "long")}. Transfers are not counted.
          {month.excluded > 0 && ` Left out while waiting for a rate: ${month.excluded}.`}
        </p>
      </section>
      </div>

      {slices.length > 0 && (
        <section className="spend-strip on-heat" aria-label="Spending by category">
          <div>
            <h2>Where {monthName(thisMonth, "long")} went</h2>
            <p className="muted">{slices[0].name} is the biggest, {percent(slices[0].value, month.expense)} of spending.</p>
            <Link className="btn" to={`${root}/expenses`}>See all expenses</Link>
          </div>
          <Bubbles slices={slices} total={month.expense} selected={slices[0].id} onSelect={() => navigate(`${root}/expenses`)}
            label={(s) => `${s.name}, ${base(s.value)}. Open expenses`} />
        </section>
      )}

      <section className="card ask">
        <div><h2>Want a second look at this month?</h2><p className="muted">Get tips from your figures, or ask the AI.</p></div>
        <Link className="btn" to={`${root}/advice`}>Get advice</Link>
      </section>

      <div className="cols">
        <section className="card">
          <div className="card-head">
            <h2>Recent transactions</h2>
            <Link className="btn quiet" to={`${root}/transactions`}>View all</Link>
          </div>
          {transactions.length === 0 && <p className="muted">No transactions yet. Use Add to record your first.</p>}
          <ul className="rows">{newestFirst(transactions).slice(0, 5).map((t) => <TransactionRow key={t.id} t={t} />)}</ul>
        </section>
        <section className="card">
          <div className="card-head"><h2>{monthName(thisMonth, "long")} budgets</h2></div>
          {spending.length > 0 && <p className="muted small">The line marks today, day {day} of {daysInMonth}.</p>}
          {spending.length === 0 && <p className="muted">No budgets yet. <Link to={`${root}/budgets`}>Set one</Link>.</p>}
          <ul className="rows">
            {spending.map((b) => <BudgetProgress key={b.category} name={nameOf(b.category)} spent={b.spent} limit={b.limitMinor} currency={BASE} pace={day / daysInMonth} />)}
          </ul>
        </section>
      </div>

              <section className="card">
          <div className="card-head">
            <h2>Cash flow, {flow[0].name} to {flow[5].name}</h2>
            <button className="btn quiet" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>{asTable ? "Show chart" : "Show table"}</button>
          </div>
          {asTable ? (
            <div className="table-scroll">
              <table>
                <thead><tr><th scope="col">Month</th><th scope="col">Income</th><th scope="col">Expenses</th></tr></thead>
                <tbody>{flow.map((f) => <tr key={f.name}><th scope="row">{f.name}</th><td>{base(f.income)}</td><td>{base(f.expense)}</td></tr>)}</tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="legend">
                <span><i style={{ background: "var(--income)" }} />Income ({BASE})</span>
                <span><i style={{ background: "var(--expense)" }} />Expenses ({BASE})</span>
              </div>
              <Bars3D data={flow} unit={unit} format={base} />
            </>
          )}
        </section>
    </>
  );
}
