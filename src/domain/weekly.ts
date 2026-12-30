/** One week, Monday to Sunday, compared fairly with the week before. */
import { convert, periodTotals, type Account, type Transaction } from "./ledger";
import { money, type CurrencyCode } from "./money";

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const mondayOf = (date: string) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

/** `back` is 0 for this week. A week still running is compared with the same days of the one before. */
export function weeklySummary(transactions: Transaction[], accounts: Account[], base: CurrencyCode, today: string, back = 0) {
  const from = addDays(mondayOf(today), -7 * back);
  const end = addDays(from, 6);
  const to = end < today ? end : today;
  const totals = periodTotals(transactions, accounts, base, from, to);
  const before = periodTotals(transactions, accounts, base, addDays(from, -7), addDays(to, -7));
  const categories = [...new Set([...totals.byCategory.keys(), ...before.byCategory.keys()])]
    .map((id) => ({ id, value: totals.byCategory.get(id) ?? 0, change: (totals.byCategory.get(id) ?? 0) - (before.byCategory.get(id) ?? 0) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  let biggest: { t: Transaction; value: number } | null = null;
  for (const t of transactions) {
    if (t.type !== "expense" || t.date < from || t.date > to) continue;
    const account = accounts.find((a) => a.id === t.accountId);
    const value = account && convert(money(t.amountMinor, account.currency), base, t.rate)?.minor;
    if (value && value > (biggest?.value ?? 0)) biggest = { t, value };
  }
  return { from, to, end, partial: to < end, totals, before, categories, biggest };
}
