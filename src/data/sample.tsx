/** Sample data for the /demo routes. Signed-in users get FirestoreLedger instead. */
import { useState, type ReactNode } from "react";
import { StoreContext, type Category, type Store } from "./store";
import type { Recurring } from "../domain/recurring";
import type { Account, Budget, Goal, Rate, Transaction } from "../domain/ledger";

export const BASE = "GHS";
export const TODAY = "2026-12-28";

export const usdGhs: Rate = { from: "USD", to: "GHS", value: "12.80", date: TODAY, source: "Illustrative rate" };
export const latestRates: Rate[] = [usdGhs];

export const accounts: Account[] = [
  { id: "wallet", name: "Main wallet", kind: "Cash", currency: "GHS", openingMinor: 310000 },
  { id: "bank", name: "Dollar account", kind: "Bank", currency: "USD", openingMinor: 20000 },
  { id: "momo", name: "Mobile money", kind: "Mobile money", currency: "GHS", openingMinor: 90000 },
];

export const budgets: Budget[] = [
  { category: "Food and dining", limitMinor: 100000, currency: BASE },
  { category: "Transport", limitMinor: 50000, currency: BASE },
  { category: "Shopping", limitMinor: 45000, currency: BASE },
];

export const goals: Goal[] = [
  { id: "g1", name: "Emergency fund", accountId: "wallet", targetMinor: 1200000, savedMinor: 450000, targetDate: "2027-08-31" },
  { id: "g2", name: "Laptop", accountId: "bank", targetMinor: 90000, savedMinor: 15000, targetDate: "2027-04-30" },
];

const rule = (id: string, type: Recurring["type"], note: string, category: string, accountId: string, amountMinor: number, start: string): Recurring =>
  ({ id, type, note, category, accountId, amountMinor, start, every: "month", count: 0 });
export const recurring: Recurring[] = [
  rule("gym", "expense", "Gym membership", "Health", "momo", 25000, "2026-12-27"),
  rule("pay", "income", "Salary", "Salary", "wallet", 360000, "2027-01-01"),
  rule("rent", "expense", "Rent and utilities", "Bills and utilities", "wallet", 120000, "2027-01-03"),
  rule("soft", "expense", "Software subscription", "Other", "bank", 1200, "2027-01-20"),
];

const names = {
  expense: ["Food and dining", "Transport", "Bills and utilities", "Shopping", "Health", "Other"],
  income: ["Salary", "Freelance", "Other income"],
};
// In the sample, a category's id is its name.
const sampleCategories: Category[] = (["expense", "income"] as const).flatMap((type) =>
  names[type].map((name) => ({ id: name, name, type })),
);

let n = 0;
const entry = (type: "income" | "expense", date: string, note: string, category: string, accountId: string, amountMinor: number): Transaction => ({
  id: `s${++n}`, type, date, note, category, accountId, amountMinor,
  rate: accountId === "bank" ? { ...usdGhs, date } : undefined,
});

/** Earlier months: [month, salary, rent and bills, other spending] in pesewas. */
const history: [string, number, number, number][] = [
  ["07", 360000, 120000, 82000], ["08", 410000, 125000, 111000], ["09", 390000, 118000, 90000],
  ["10", 455000, 130000, 121000], ["11", 430000, 126000, 92000],
];

const initial: Transaction[] = [
  ...history.flatMap(([m, pay, bills, other]) => [
    entry("income", `2026-${m}-01`, "Salary", "Salary", "wallet", pay),
    entry("expense", `2026-${m}-03`, "Rent and utilities", "Bills and utilities", "wallet", bills),
    entry("expense", `2026-${m}-15`, "Everyday spending", "Other", "wallet", other),
  ]),
  entry("income", "2026-12-01", "Salary", "Salary", "wallet", 360000),
  entry("expense", "2026-12-03", "Electricity and water", "Bills and utilities", "wallet", 31950),
  entry("expense", "2026-12-08", "Market shopping", "Food and dining", "wallet", 57350),
  { id: "x1", type: "transfer", date: "2026-12-12", note: "Top up wallet", accountId: "bank", amountMinor: 5000, toAccountId: "wallet", toAmountMinor: 64000, rate: { ...usdGhs, value: "13.10", date: "2026-12-12" } },
  { id: "x2", type: "transfer", date: "2026-11-20", note: "To mobile money", accountId: "bank", amountMinor: 2000, toAccountId: "momo", toAmountMinor: 25900, rate: { ...usdGhs, value: "13.00", date: "2026-11-20" } },
  entry("expense", "2026-11-06", "Bus fare", "Transport", "momo", 4500),
  entry("expense", "2026-11-19", "Bus fare", "Transport", "momo", 5000),
  entry("expense", "2026-12-04", "Bus fare", "Transport", "momo", 4000),
  entry("expense", "2026-10-10", "Music streaming", "Other", "momo", 1500),
  entry("expense", "2026-11-10", "Music streaming", "Other", "momo", 1500),
  entry("expense", "2026-12-10", "Music streaming", "Other", "momo", 1500),
  entry("expense", "2026-12-15", "Shoes", "Shopping", "momo", 46000),
  entry("expense", "2026-12-20", "Software subscription", "Other", "bank", 1200),
  entry("expense", "2026-12-24", "Taxi to airport", "Transport", "momo", 27800),
  entry("expense", "2026-12-25", "Mobile data", "Bills and utilities", "momo", 6500),
  entry("expense", "2026-12-26", "Ride fare", "Transport", "wallet", 4200),
  entry("income", "2026-12-27", "Freelance payment", "Freelance", "bank", 10000),
  entry("expense", "2026-12-28", "Groceries", "Food and dining", "wallet", 18650),
];

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export function SampleLedger({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState(initial);
  const [accountList, setAccounts] = useState(accounts);
  const [categoryList, setCategories] = useState(sampleCategories);
  const [budgetList, setBudgets] = useState(budgets);
  const [goalList, setGoals] = useState(goals);
  const [rules, setRules] = useState(recurring);
  const store: Store = {
    root: "/demo",
    base: BASE,
    today: TODAY,
    accounts: accountList,
    categories: categoryList,
    transactions,
    budgets: budgetList,
    goals: goalList,
    recurring: rules,
    latestRates,
    saveRecurring: async (r) => setRules((all) => upsert(all, r)),
    removeRecurring: async (id) => setRules((all) => all.filter((r) => r.id !== id)),
    recordRecurring: async (r, t) => {
      setTransactions((all) => upsert(all, t));
      setRules((all) => upsert(all, { ...r, count: r.count + 1 }));
    },
    saveBudget: async (b) => setBudgets((all) => [...all.filter((x) => x.category !== b.category), b]),
    removeBudget: async (category) => setBudgets((all) => all.filter((x) => x.category !== category)),
    saveGoal: async (g) => setGoals((all) => upsert(all, g)),
    removeGoal: async (id) => setGoals((all) => all.filter((g) => g.id !== id)),
    // Keyed by id, so a double submit cannot record twice.
    saveTransaction: async (t) => setTransactions((all) => upsert(all, t)),
    saveTransactions: async (list) => setTransactions((all) => [...all, ...list]),
    removeTransaction: async (id) => setTransactions((all) => all.filter((t) => t.id !== id)),
    saveAccount: async (a) => setAccounts((all) => upsert(all, a)),
    saveCategory: async (c) => setCategories((all) => upsert(all, c)),
    setBase: async () => { throw new Error("The sample ledger stays in GHS."); },
  };
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
