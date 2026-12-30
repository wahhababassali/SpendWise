/** Alerts worked out from the records each time. Nothing is stored or pushed to the device. */
import { Link } from "react-router-dom";
import { useLedger } from "../data/store";
import { useDue } from "./Due";
import { accountBalance, convert, periodTotals } from "../domain/ledger";
import { budgetRows, shortfalls } from "../domain/planning";
import { formatMoney, money } from "../domain/money";

export function useAlerts() {
  const { root, budgets, goals, categories, transactions, accounts, latestRates, base, today } = useLedger();
  const due = useDue();
  const month = periodTotals(transactions, accounts, base, `${today.slice(0, 7)}-01`, today);
  const nameOf = (id: string) => (id === "total" ? "All spending" : categories.find((c) => c.id === id)?.name ?? "A category");
  const alerts: { id: string; title: string; detail: string; to: string }[] = [];
  const { rows, stale } = budgetRows(budgets, month.byCategory, month.expense, base);
  for (const b of rows) {
    if (b.spent * 100 < b.limitMinor * 80) continue;
    alerts.push({
      id: `b-${b.category}`,
      title: `${nameOf(b.category)} ${b.spent > b.limitMinor ? "is over budget" : "is close to its budget"}`,
      detail: `${formatMoney(money(b.spent, base))} of ${formatMoney(money(b.limitMinor, base))} this month.`,
      to: `${root}/budgets`,
    });
  }
  if (due.length) alerts.push({ id: "due", title: "Recurring entries are due", detail: `${due.map((d) => d.rule.note).join(", ")}.`, to: `${root}/recurring` });
  if (stale.length) alerts.push({ id: "stale", title: "Budgets need your new currency", detail: `${stale.length} budget(s) were set before the base currency changed.`, to: `${root}/budgets` });
  for (const s of shortfalls(goals, accounts, transactions)) {
    alerts.push({ id: `s-${s.account.id}`, title: `${s.account.name} no longer covers its goals`, detail: `${formatMoney(money(s.set, s.account.currency))} set aside, ${formatMoney(money(s.balance, s.account.currency))} held.`, to: `${root}/goals` });
  }
  for (const g of goals.filter((g) => g.savedMinor >= g.targetMinor)) {
    alerts.push({ id: `g-${g.id}`, title: `${g.name} is reached`, detail: "The full target is set aside.", to: `${root}/goals` });
  }
  const pending = transactions.filter((t) => {
    if (t.type === "transfer") return false;
    const account = accounts.find((a) => a.id === t.accountId);
    return !!account && !convert(money(t.amountMinor, account.currency), base, t.rate);
  }).length;
  if (pending) alerts.push({ id: "pending", title: "Entries waiting for a rate", detail: `${pending} entry(ies) are left out of totals. Edit one to add its rate.`, to: `${root}/transactions` });
  const unconverted = accounts.filter((a) => a.currency !== base && accountBalance(a, transactions).minor !== 0 && !latestRates.some((r) => r.from === a.currency && r.to === base));
  if (unconverted.length) alerts.push({ id: "rates", title: "Total balance is incomplete", detail: `No current rate for ${unconverted.map((a) => a.name).join(", ")}.`, to: `${root}/accounts` });
  return alerts;
}

export function Notifications() {
  const alerts = useAlerts();
  return (
    <>
      <h1>Notifications</h1>
      <p className="muted">These update as your records change. SpendWise does not send emails or push messages.</p>
      {alerts.length === 0 ? (
        <div className="card"><p>Nothing needs your attention.</p></div>
      ) : (
        <ul className="rows card">
          {alerts.map((a) => (
            <li className="row" key={a.id}>
              <span className="grow"><strong>{a.title}</strong><span className="meta">{a.detail}</span></span>
              <Link className="btn quiet" to={a.to} aria-label={`Open: ${a.title}`}>Open</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
