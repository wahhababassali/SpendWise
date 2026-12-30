/** What a currency transfer cost, compared with a market rate. An estimate: rates move during the day. */
import Decimal from "decimal.js";
import { convert, type Account, type Rate, type Transaction } from "./ledger";
import { money, type CurrencyCode } from "./money";

export type Transfer = Extract<Transaction, { type: "transfer" }>;

const places = (d: Decimal) => d.toDecimalPlaces(12, Decimal.ROUND_HALF_EVEN).toFixed();

/** A from→to rate worked out from each currency's rate to the base. Null when either is missing. */
export function crossRate(from: CurrencyCode, to: CurrencyCode, base: CurrencyCode, latest: Rate[]): Rate | null {
  if (from === to) return null;
  const toBase = (c: CurrencyCode) => (c === base ? null : latest.find((r) => r.from === c && r.to === base));
  const a = toBase(from), b = toBase(to);
  if ((from !== base && !a) || (to !== base && !b)) return null;
  const value = places(new Decimal(a?.value ?? 1).div(b?.value ?? 1));
  if (!/^\d{1,12}(\.\d{1,12})?$/.test(value) || !/[1-9]/.test(value)) return null;
  const source = (a ?? b)!;
  return { from, to, value, date: source.date, source: source.source };
}

export const invertRate = (value: string) => places(new Decimal(1).div(value));

/** `cost` is in the received currency. Negative means the transfer beat the market rate. */
export function transferCost(sent: number, received: number, rate: Rate) {
  const expected = convert(money(sent, rate.from), rate.to, rate)!.minor;
  if (expected <= 0) return null;
  const cost = expected - received;
  const tenths = new Decimal(cost).times(1000).div(expected).toDecimalPlaces(0).toNumber();
  return { expected, cost, tenths };
}

export function feeReport(transactions: Transaction[], accounts: Account[], base: CurrencyCode, latest: Rate[]) {
  const rows: { t: Transfer; from: Account; to: Account; cost: number; tenths: number; inBase: number | null }[] = [];
  const missing: { t: Transfer; from: Account; to: Account }[] = [];
  for (const t of transactions) {
    if (t.type !== "transfer") continue;
    const from = accounts.find((a) => a.id === t.accountId), to = accounts.find((a) => a.id === t.toAccountId);
    if (!from || !to || from.currency === to.currency) continue;
    const rate = t.rate?.from === from.currency && t.rate.to === to.currency ? t.rate : undefined;
    const result = rate && transferCost(t.amountMinor, t.toAmountMinor, rate);
    if (!rate || !result) { missing.push({ t, from, to }); continue; }
    // Value the loss in the base currency, using the transfer's own rate where it involves the base.
    const toBase = from.currency === base
      ? { from: to.currency, to: base, value: invertRate(rate.value), date: rate.date, source: rate.source }
      : latest.find((r) => r.from === to.currency && r.to === base);
    rows.push({ t, from, to, cost: result.cost, tenths: result.tenths, inBase: convert(money(result.cost, to.currency), base, toBase)?.minor ?? null });
  }
  rows.sort((a, b) => b.t.date.localeCompare(a.t.date));

  const routes = [...new Set(rows.map((r) => `${r.from.id}>${r.to.id}`))].map((key) => {
    const list = rows.filter((r) => `${r.from.id}>${r.to.id}` === key);
    // Weighted by size, so one tiny transfer can't dominate.
    const expected = list.reduce((n, r) => n + r.cost + r.t.toAmountMinor, 0);
    const cost = list.reduce((n, r) => n + r.cost, 0);
    return { key, from: list[0].from, to: list[0].to, count: list.length, tenths: Math.round((cost * 1000) / expected) };
  }).sort((a, b) => a.tenths - b.tenths);

  return { rows, missing, routes, total: rows.reduce((n, r) => n + (r.inBase ?? 0), 0), unvalued: rows.filter((r) => r.inBase === null).length };
}
