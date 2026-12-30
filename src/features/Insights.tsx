import { useState } from "react";
import { Link } from "react-router-dom";
import { Repeat, Sparkles, TrendingUp, TriangleAlert } from "lucide-react";
import { useLedger } from "../data/store";
import { forecast, repeats, unusual } from "../domain/insights";
import { formatMoney, money } from "../domain/money";
import { shortDate } from "../design/ui";

export function Insights() {
  const { transactions, accounts, categories, budgets, recurring, base, today, root, saveRecurring } = useLedger();
  const [message, setMessage] = useState("");
  const show = (minor: number) => formatMoney(money(minor, base));
  const nameOf = (id: string) => categories.find((c) => c.id === id)?.name ?? "Uncategorised";
  const month = forecast(transactions, accounts, base, recurring, today);
  const odd = unusual(transactions, accounts, base, today);
  const found = repeats(transactions, recurring, today);
  const total = budgets.find((b) => b.category === "total" && b.currency === base);
  // The question carries figures and category names only, never notes. The person sees it before sending.
  const ask = (question: string) => (
    <Link className="btn quiet ask-ai" to={`${root}/advice`} state={{ question }}><Sparkles aria-hidden size={16} />Ask AI</Link>
  );

  if (!month && !odd.length && !found.length && !message) return null;
  return (
    <section className="card insights" aria-labelledby="insights-title">
      <h2 id="insights-title">Smart insights</h2>
      <ul>
        {month && (
          <li>
            <span className="orb"><TrendingUp aria-hidden size={20} /></span>
            <div>
              <strong>About {show(month.expected)} this month</strong>
              <p className="muted small">
                {show(month.spent)} spent so far. Estimated from {month.months ? `the last ${month.months === 1 ? "month" : `${month.months} months`}` : "your daily pace"}.
                {total && ` ${month.expected > total.limitMinor ? `That is ${show(month.expected - total.limitMinor)} over` : "That is within"} your total budget.`}
              </p>
              {ask(`I have spent ${show(month.spent)} this month and may reach ${show(month.expected)}. How can I keep it lower?`)}
            </div>
          </li>
        )}
        {odd.map((o) => (
          <li key={o.t.id}>
            <span className="orb"><TriangleAlert aria-hidden size={20} /></span>
            <div>
              <strong>Unusual: {o.t.note || nameOf(o.t.category)}, {show(o.value)}</strong>
              <p className="muted small">{shortDate(o.t.date)}. About {o.times} times your usual {nameOf(o.t.category)} expense of {show(o.usual)}.</p>
              {ask(`One ${nameOf(o.t.category)} expense was ${show(o.value)}, while my usual is ${show(o.usual)}. How should I plan for costs like this?`)}
            </div>
          </li>
        ))}
        {found.map((r) => {
          const account = accounts.find((a) => a.id === r.last.accountId)!;
          const amount = formatMoney(money(r.last.amountMinor, account.currency));
          return (
            <li key={r.last.id}>
              <span className="orb"><Repeat aria-hidden size={20} /></span>
              <div>
                <strong>{r.last.note} looks {r.every === "month" ? "monthly" : "weekly"}</strong>
                <p className="muted small">{amount}, seen {r.count} times. Next around {shortDate(r.next)}.</p>
                <div className="insight-actions">
                  <button className="btn secondary" aria-label={`Add ${r.last.note} to recurring`} onClick={() => {
                    const { type, accountId, category, amountMinor, note } = r.last;
                    setMessage(`${note} added to Recurring.`);
                    saveRecurring({ id: crypto.randomUUID(), type, accountId, category, amountMinor, note: note.trim(), every: r.every, start: r.next, count: 0 })
                      .catch(() => setMessage("That wasn't saved. Please try again."));
                  }}>Add to Recurring</button>
                  {ask(`I pay ${amount} every ${r.every} in ${nameOf(r.last.category)}. How do I decide if it is worth keeping?`)}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p role="status" className="small">{message}</p>
      <p className="muted small">Worked out on your device. Estimates, not guarantees.</p>
    </section>
  );
}
