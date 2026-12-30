/** Budgets, savings goals, periods, alerts and export. Pure functions over the ledger. */
import Decimal from "decimal.js";
import { accountBalance, type Account, type Budget, type Goal, type Transaction, convert } from "./ledger";
import { type CurrencyCode, decimalsFor, money } from "./money";

export const shiftMonth = (ym: string, by: number) =>
  new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + by, 1)).toISOString().slice(0, 7);
export const monthDays = (ym: string) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
const dayOf = (ym: string, day: number) => `${ym}-${String(Math.min(day, monthDays(ym))).padStart(2, "0")}`;

export const periods = { month: "This month", last: "Last month", quarter: "Last 3 months", half: "Last 6 months", year: "This year" } as const;
export type PeriodKey = keyof typeof periods;

/** A range and the equally long one before it. A range ending today is compared up to the same day. */
export function periodRange(key: PeriodKey, today: string) {
  const current = today.slice(0, 7);
  const day = +today.slice(8);
  const length = { month: 1, last: 1, quarter: 3, half: 6, year: +today.slice(5, 7) }[key];
  const lastMonth = key === "last" ? shiftMonth(current, -1) : current;
  const endDay = key === "last" ? 31 : day;
  const first = shiftMonth(lastMonth, 1 - length);
  const back = key === "year" ? 12 : length;
  return {
    from: `${first}-01`,
    to: dayOf(lastMonth, endDay),
    prevFrom: `${shiftMonth(first, -back)}-01`,
    prevTo: dayOf(shiftMonth(lastMonth, -back), endDay),
    months: Array.from({ length }, (_, i) => shiftMonth(first, i)),
  };
}

/** Budgets set in another currency are returned separately; they are never silently converted. */
export function budgetRows(budgets: Budget[], byCategory: Map<string, number>, expense: number, base: CurrencyCode) {
  const rows = budgets
    .filter((b) => b.currency === base)
    .map((b) => ({ ...b, spent: b.category === "total" ? expense : byCategory.get(b.category) ?? 0 }))
    .sort((a, b) => Number(b.category === "total") - Number(a.category === "total") || b.spent / b.limitMinor - a.spent / a.limitMinor);
  return { rows, stale: budgets.filter((b) => b.currency !== base) };
}

export function goalStatus(goal: Goal, today: string) {
  const remaining = Math.max(goal.targetMinor - goal.savedMinor, 0);
  const percent = Math.floor((goal.savedMinor * 100) / goal.targetMinor);
  const overdue = !!goal.targetDate && goal.targetDate < today && remaining > 0;
  let monthly: number | null = null;
  if (goal.targetDate && !overdue && remaining > 0) {
    const months = (+goal.targetDate.slice(0, 4) - +today.slice(0, 4)) * 12 + +goal.targetDate.slice(5, 7) - +today.slice(5, 7);
    monthly = new Decimal(remaining).div(Math.max(months, 1)).toDecimalPlaces(0, Decimal.ROUND_UP).toNumber();
  }
  return { remaining, percent, overdue, monthly };
}

/** Goals earmark money already in an account. This finds accounts that no longer cover their goals. */
export function shortfalls(goals: Goal[], accounts: Account[], transactions: Transaction[]) {
  return accounts.flatMap((account) => {
    const set = goals.filter((g) => g.accountId === account.id).reduce((n, g) => n + g.savedMinor, 0);
    const balance = accountBalance(account, transactions).minor;
    return set > 0 && set > balance ? [{ account, set, balance }] : [];
  });
}

const plain = (minor: number, currency: CurrencyCode) =>
  new Decimal(minor).div(new Decimal(10).pow(decimalsFor(currency))).toFixed(decimalsFor(currency));
/** Quote every cell, and stop spreadsheet apps from running typed text as a formula. */
const cell = (text: string) => `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;

export function toCsv(transactions: Transaction[], accounts: Account[], categories: { id: string; name: string }[], base: CurrencyCode) {
  const header = ["Date", "Type", "Category", "Note", "Account", "Currency", "Amount", "To account", "To currency", "Amount received", `Converted (${base})`, "Rate", "Rate date", "Rate source"];
  const lines = transactions.map((t) => {
    const account = accounts.find((a) => a.id === t.accountId);
    const currency = account?.currency ?? base;
    const to = t.type === "transfer" ? accounts.find((a) => a.id === t.toAccountId) : undefined;
    const rate = t.type === "transfer" || currency === base ? undefined : t.rate;
    const converted = t.type === "transfer" ? null : convert(money(t.amountMinor, currency), base, t.rate);
    return [
      t.date, t.type,
      t.type === "transfer" ? "" : categories.find((c) => c.id === t.category)?.name ?? "",
      t.note, account?.name ?? "", currency, plain(t.amountMinor, currency),
      to?.name ?? "", to?.currency ?? "", t.type === "transfer" && to ? plain(t.toAmountMinor, to.currency) : "",
      converted ? plain(converted.minor, base) : "",
      rate?.to === base ? rate.value : "", rate?.to === base ? rate.date : "", rate?.to === base ? rate.source : "",
    ];
  });
  return [header, ...lines].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
