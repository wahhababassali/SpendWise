import Decimal from "decimal.js";
import { type CurrencyCode, type Money, decimalsFor, money } from "./money";

/** A rate is a record: how many units of `to` one unit of `from` buys, as a string, dated and sourced. */
export interface Rate {
  from: CurrencyCode;
  to: CurrencyCode;
  value: string;
  date: string;
  source: string;
}

export interface Account {
  id: string;
  name: string;
  kind: "Cash" | "Bank" | "Mobile money";
  currency: CurrencyCode;
  openingMinor: number;
  archived?: boolean;
}

interface Base {
  id: string;
  date: string; // YYYY-MM-DD
  note: string;
  /** Increments on every edit; rules use it to reject replayed writes. */
  version?: number;
}
export type Transaction =
  | (Base & { type: "income" | "expense"; accountId: string; amountMinor: number; category: string; rate?: Rate })
  | (Base & { type: "transfer"; accountId: string; amountMinor: number; toAccountId: string; toAmountMinor: number; rate?: Rate }); // market rate from→to, to estimate the cost

/** Monthly limit. `category` is a category id, or "total" for all spending. */
export interface Budget {
  category: string;
  limitMinor: number;
  currency: CurrencyCode; // the base currency when it was set
}

/** Money set aside inside an account. It is part of that balance, never added to it. */
export interface Goal {
  id: string;
  name: string;
  accountId: string; // the goal uses this account's currency
  targetMinor: number;
  savedMinor: number;
  targetDate?: string;
}

/** Returns null when no rate exists. Never assumes 1:1. Rounds half to even. */
export function convert(amount: Money, to: CurrencyCode, rate: Rate | undefined): Money | null {
  if (amount.currency === to) return amount;
  if (!rate || rate.from !== amount.currency || rate.to !== to) return null;
  const minor = new Decimal(amount.minor)
    .div(new Decimal(10).pow(decimalsFor(amount.currency)))
    .times(rate.value)
    .times(new Decimal(10).pow(decimalsFor(to)))
    .toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN);
  return money(minor.toNumber(), to);
}

export function accountBalance(account: Account, transactions: Transaction[]): Money {
  let minor = account.openingMinor;
  for (const t of transactions) {
    if (t.type === "transfer") {
      if (t.accountId === account.id) minor -= t.amountMinor;
      if (t.toAccountId === account.id) minor += t.toAmountMinor;
    } else if (t.accountId === account.id) {
      minor += t.type === "income" ? t.amountMinor : -t.amountMinor;
    }
  }
  return money(minor, account.currency);
}

/** Converted total of balances, using latest rates. Unconvertible accounts are listed, not guessed. */
export function netWorth(accounts: Account[], transactions: Transaction[], base: CurrencyCode, latest: Rate[]) {
  const rows = accounts.map((account) => {
    const balance = accountBalance(account, transactions);
    const rate = latest.find((r) => r.from === account.currency && r.to === base);
    return { account, balance, rate, converted: convert(balance, base, rate) };
  });
  return {
    rows,
    total: money(rows.reduce((n, r) => n + (r.converted?.minor ?? 0), 0), base),
    excluded: rows.filter((r) => !r.converted),
  };
}

/** Income and expense for a date range, converted with each record's own snapshot. Transfers never count. */
export function periodTotals(
  transactions: Transaction[],
  accounts: Account[],
  base: CurrencyCode,
  from: string,
  to: string,
) {
  let income = 0;
  let expense = 0;
  let excluded = 0;
  const byCategory = new Map<string, number>();
  for (const t of transactions) {
    if (t.type === "transfer" || t.date < from || t.date > to) continue;
    const account = accounts.find((a) => a.id === t.accountId);
    const value = account ? convert(money(t.amountMinor, account.currency), base, t.rate) : null;
    if (!value) {
      excluded++;
    } else if (t.type === "income") {
      income += value.minor;
    } else {
      expense += value.minor;
      byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + value.minor);
    }
  }
  return { income, expense, net: income - expense, excluded, byCategory };
}

/** Savings rate in tenths of a percent, or null without income. */
export const savingsRate = (income: number, expense: number): number | null =>
  income > 0 ? new Decimal(income - expense).times(1000).div(income).toDecimalPlaces(0).toNumber() : null;
