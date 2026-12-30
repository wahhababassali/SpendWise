/** Repeating entries. Nothing is recorded until the person confirms each occurrence. */
import type { Rate, Transaction } from "./ledger";
import { monthDays, shiftMonth } from "./planning";

export const frequencies = { week: "Every week", month: "Every month", year: "Every year" } as const;

export interface Recurring {
  id: string;
  type: "income" | "expense";
  accountId: string;
  category: string;
  amountMinor: number;
  note: string;
  every: keyof typeof frequencies;
  start: string; // first date of the series, YYYY-MM-DD
  count: number; // occurrences already confirmed or skipped
  paused?: boolean;
}

/** The nth date, always worked out from the start, so a 31st stays a 31st after February. */
export function occurrence(start: string, every: Recurring["every"], n: number): string {
  if (every === "week") {
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + 7 * n);
    return date.toISOString().slice(0, 10);
  }
  const month = shiftMonth(start.slice(0, 7), every === "year" ? 12 * n : n);
  return `${month}-${String(Math.min(+start.slice(8), monthDays(month))).padStart(2, "0")}`;
}

export const nextDate = (r: Recurring) => occurrence(r.start, r.every, r.count);

/** The next unhandled date of each active rule, up to and including `until`, oldest first. */
export const dueBy = (rules: Recurring[], until: string) =>
  rules
    .filter((r) => !r.paused)
    .map((rule) => ({ rule, date: nextDate(rule) }))
    .filter((d) => d.date <= until)
    .sort((a, b) => a.date.localeCompare(b.date));

/** The id comes from the rule and date, so confirming twice cannot record twice. */
export function toTransaction(r: Recurring, date: string, rate?: Rate): Transaction {
  const { type, accountId, category, amountMinor, note } = r;
  return { id: `r-${r.id}-${date}`, type, date, accountId, category, amountMinor, note, version: 1, ...(rate && { rate }) };
}
