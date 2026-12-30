/** Patterns worked out on the device. Every figure comes from the records, and each says how it was found. */
import { convert, type Account, type Transaction } from "./ledger";
import { money, type CurrencyCode } from "./money";
import { monthDays, shiftMonth } from "./planning";
import { dueBy, occurrence, type Recurring } from "./recurring";
import { addDays } from "./weekly";

type Entry = Extract<Transaction, { type: "income" | "expense" }>;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** Expenses with their value in the base currency. Those without a rate are left out. */
function valued(transactions: Transaction[], accounts: Account[], base: CurrencyCode) {
  const out: { t: Entry; value: number }[] = [];
  for (const t of transactions) {
    if (t.type !== "expense") continue;
    const account = accounts.find((a) => a.id === t.accountId);
    const value = account && convert(money(t.amountMinor, account.currency), base, t.rate);
    if (value) out.push({ t, value: value.minor });
  }
  return out;
}

/**
 * Expected spending for the whole month. With history: what you usually spend after this day of the month.
 * Without it: this month's daily pace, once a week has passed. Never less than the recurring bills still due.
 */
export function forecast(transactions: Transaction[], accounts: Account[], base: CurrencyCode, recurring: Recurring[], today: string) {
  const all = valued(transactions, accounts, base).filter((x) => x.t.date <= today);
  const month = today.slice(0, 7), day = +today.slice(8), length = monthDays(month);
  const spent = all.filter((x) => x.t.date.startsWith(month)).reduce((n, x) => n + x.value, 0);

  const first = transactions.reduce((min, t) => (t.date < min ? t.date : min), today).slice(0, 7);
  const past = [1, 2, 3].map((back) => shiftMonth(month, -back)).filter((m) => m >= first);
  let rest: number;
  if (past.length) {
    const after = past.map((m) => all.filter((x) => x.t.date.startsWith(m) && +x.t.date.slice(8) > day).reduce((n, x) => n + x.value, 0));
    rest = Math.round(after.reduce((a, b) => a + b, 0) / past.length);
  } else {
    if (day < 7 || !spent) return null;
    rest = Math.round((spent / day) * (length - day));
  }

  const end = `${month}-${length}`;
  let due = 0;
  for (const { rule, date } of dueBy(recurring, end)) {
    if (rule.type !== "expense" || !date.startsWith(month)) continue;
    const account = accounts.find((a) => a.id === rule.accountId);
    if (account?.currency === base) due += rule.amountMinor; // other currencies have no rate for a future date
  }
  return { spent, expected: spent + Math.max(rest, due), months: past.length, due };
}

/** Expenses in the last 30 days at least 2.5 times the usual for their category (from 3 or more earlier ones). */
export function unusual(transactions: Transaction[], accounts: Account[], base: CurrencyCode, today: string) {
  const all = valued(transactions, accounts, base);
  const since = addDays(today, -30);
  return all
    .filter((x) => x.t.date > since && x.t.date <= today)
    .flatMap((x) => {
      const earlier = all.filter((y) => y.t.category === x.t.category && y.t.date < x.t.date).map((y) => y.value);
      if (earlier.length < 3) return [];
      const usual = median(earlier);
      return x.value * 2 >= usual * 5 ? [{ t: x.t, value: x.value, usual, times: Math.round((x.value * 10) / usual) / 10 }] : [];
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 3);
}

/** Same description, account and category at least 3 times, evenly spaced, with similar amounts, and still going. */
export function repeats(transactions: Transaction[], recurring: Recurring[], today: string) {
  const groups = new Map<string, Entry[]>();
  for (const t of transactions) {
    if (t.type !== "expense" || !t.note.trim() || t.date > today) continue;
    const key = `${t.note.trim().toLowerCase()}|${t.accountId}|${t.category}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  const out: { last: Entry; every: "week" | "month"; count: number; next: string }[] = [];
  for (const list of groups.values()) {
    if (list.length < 3) continue;
    const recent = [...list].sort((a, b) => a.date.localeCompare(b.date)).slice(-4);
    const gaps = recent.slice(1).map((t, i) => daysBetween(recent[i].date, t.date));
    const every = gaps.every((g) => g >= 26 && g <= 35) ? "month" : gaps.every((g) => g >= 6 && g <= 8) ? "week" : null;
    if (!every) continue;
    const last = recent[recent.length - 1];
    const usual = median(recent.map((t) => t.amountMinor));
    if (recent.some((t) => Math.abs(t.amountMinor - usual) * 10 > usual)) continue;
    if (daysBetween(last.date, today) > (every === "month" ? 45 : 11)) continue; // stopped
    const name = last.note.trim().toLowerCase();
    if (recurring.some((r) => r.note.trim().toLowerCase() === name && r.accountId === last.accountId)) continue;
    let n = 1;
    while (occurrence(last.date, every, n) < today) n++;
    out.push({ last, every, count: list.length, next: occurrence(last.date, every, n) });
  }
  return out.slice(0, 3);
}
