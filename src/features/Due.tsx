/** Entries that have come due, each waiting to be added or skipped. */
import { useState } from "react";
import { useLedger } from "../data/store";
import { dueBy, toTransaction, type Recurring } from "../domain/recurring";
import { formatMoney, money } from "../domain/money";
import { shortDate } from "../design/ui";

export function useDue() {
  const { recurring, today } = useLedger();
  return dueBy(recurring, today);
}

export function DueList() {
  const { accounts, today, base, latestRates, saveRecurring, recordRecurring, removeTransaction } = useLedger();
  const due = useDue();
  const [message, setMessage] = useState<{ text: string; undo?: () => Promise<unknown> } | null>(null);
  const failed = () => setMessage({ text: "That wasn't saved. Check your connection and try again." });

  function add(rule: Recurring, date: string, currency: string) {
    // Today's rate only fits today's entry. Older ones stay "rate pending" until one is typed.
    const rate = currency !== base && date === today ? latestRates.find((r) => r.from === currency && r.to === base) : undefined;
    const entry = toTransaction(rule, date, rate);
    // Report at once: the save only resolves when the server answers, and a failure replaces this.
    setMessage({
      text: `${rule.note} added.`,
      undo: () => Promise.all([removeTransaction(entry.id), saveRecurring(rule)]),
    });
    recordRecurring(rule, entry).catch(failed);
  }
  function skip(rule: Recurring) {
    setMessage({ text: `${rule.note} skipped once.`, undo: () => saveRecurring(rule) });
    saveRecurring({ ...rule, count: rule.count + 1 }).catch(failed);
  }

  if (!due.length && !message) return null;
  return (
    <section className="card due" aria-labelledby="due-title">
      <h2 id="due-title">Due now</h2>
      {!due.length && <p className="muted">All caught up.</p>}
      <ul className="rows">
        {due.map(({ rule, date }) => {
          const account = accounts.find((a) => a.id === rule.accountId);
          return (
            <li className="due-item" key={rule.id}>
              <span className="grow">
                <strong>{rule.note}</strong>
                <span className="meta muted small">{shortDate(date)}{account ? `, ${account.name}` : ""}{account?.archived ? " (archived)" : ""}</span>
              </span>
              {account && <strong>{rule.type === "income" ? "+" : "−"}{formatMoney(money(rule.amountMinor, account.currency))}</strong>}
              <span className="due-actions">
                <button className="btn secondary" aria-label={`Skip ${rule.note}`} onClick={() => skip(rule)}>Skip</button>
                <button className="btn" aria-label={`Add ${rule.note}`} disabled={!account || account.archived} onClick={() => add(rule, date, account!.currency)}>Add</button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="due-status" role="status">
        {message?.text}
        {message?.undo && <button className="btn quiet" onClick={() => { const undo = message.undo!; setMessage(null); undo().catch(failed); }}>Undo</button>}
      </p>
    </section>
  );
}
