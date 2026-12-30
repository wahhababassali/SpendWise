import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLedger } from "../data/store";
import { dueBy } from "../domain/recurring";
import { addDays, weeklySummary } from "../domain/weekly";
import { formatMoney, money } from "../domain/money";
import { shortDate } from "../design/ui";

export function Weekly() {
  const { transactions, accounts, categories, recurring, today, base, root } = useLedger();
  const [back, setBack] = useState(0);
  const s = weeklySummary(transactions, accounts, base, today, back);
  const show = (minor: number) => formatMoney(money(minor, base));
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? "Uncategorised";
  const change = (n: number) => (n === 0 ? "no change" : `${show(Math.abs(n))} ${n > 0 ? "more" : "less"}`);
  const diff = s.totals.expense - s.before.expense;
  const coming = dueBy(recurring, addDays(today, 7));
  const top = s.categories[0]?.value ?? 0;

  return (
    <>
      <h1>Weekly summary</h1>
      <div className="week-nav">
        <button className="btn secondary icon" aria-label="Previous week" disabled={back >= 51} onClick={() => setBack(back + 1)}><ChevronLeft aria-hidden size={20} /></button>
        <p role="status"><strong>{back === 0 ? "This week" : back === 1 ? "Last week" : `${back} weeks ago`}</strong><span className="muted small">{shortDate(s.from)} to {shortDate(s.end)} {s.end.slice(0, 4)}</span></p>
        <button className="btn secondary icon" aria-label="Next week" disabled={back === 0} onClick={() => setBack(back - 1)}><ChevronRight aria-hidden size={20} /></button>
      </div>

      <section className="balance week-total" aria-labelledby="week-spent">
        <h2 id="week-spent">Spent{s.partial ? " so far" : ""}</h2>
        <p className="figure">{show(s.totals.expense)}</p>
        <p>{diff === 0 ? "The same as" : `${change(diff)} than`} {s.partial ? "by this day last week" : "the week before"}.</p>
        <p className="small muted">Money in {show(s.totals.income)}. {s.totals.net < 0 ? `Spent ${show(-s.totals.net)} more than came in.` : `Left over ${show(s.totals.net)}.`}</p>
        {s.totals.excluded > 0 && <p className="small muted">{s.totals.excluded} entries without a rate are not counted.</p>}
      </section>

      <section className="card">
        <h2>Where it went</h2>
        {!s.categories.length && <p className="muted">No spending recorded{s.partial ? " yet" : ""}.</p>}
        <ul className="week-bars">
          {s.categories.slice(0, 5).map((c) => (
            <li key={c.id}>
              <span className="split"><strong>{nameOf(c.id)}</strong><strong>{show(c.value)}</strong></span>
              <span className="week-bar" aria-hidden="true"><i style={{ width: `${Math.max(4, (c.value / top) * 100)}%` }} /></span>
              <span className="muted small">{change(c.change)}</span>
            </li>
          ))}
        </ul>
        {s.categories.length > 5 && <p className="muted small">And {s.categories.length - 5} smaller categories.</p>}
      </section>

      {s.biggest && (
        <section className="card">
          <h2>Biggest expense</h2>
          <p className="split"><span>{s.biggest.t.note || "No description"}<span className="muted small"> · {shortDate(s.biggest.t.date)}</span></span><strong>{show(s.biggest.value)}</strong></p>
        </section>
      )}

      {back === 0 && (
        <section className="card">
          <h2>Due in the next 7 days</h2>
          {!coming.length && <p className="muted">No recurring entries due. <Link to={`${root}/recurring`}>Manage recurring</Link></p>}
          <ul className="rows">
            {coming.map(({ rule, date }) => {
              const account = accounts.find((a) => a.id === rule.accountId);
              return (
                <li className="row" key={rule.id}>
                  <span className="grow"><strong>{rule.note}</strong><span className="meta">{date < today ? "Overdue since " : ""}{shortDate(date)}</span></span>
                  {account && <strong>{rule.type === "income" ? "+" : "−"}{formatMoney(money(rule.amountMinor, account.currency))}</strong>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
