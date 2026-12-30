import { createContext, useContext } from "react";
import type { Recurring } from "../domain/recurring";
import type { Account, Budget, Goal, Rate, Transaction } from "../domain/ledger";

export interface Category {
  id: string;
  name: string;
  type: "expense" | "income";
  archived?: boolean;
}

/** What every signed-in screen needs, whether it comes from sample data or Firestore. */
export interface Store {
  root: "/demo" | "/app";
  base: string;
  today: string;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
  recurring: Recurring[];
  latestRates: Rate[];
  /** Why automatic rates are missing, when they are. */
  rateNote?: string;
  saveBudget: (b: Budget) => Promise<void>;
  removeBudget: (category: string) => Promise<void>;
  saveGoal: (g: Goal) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  saveRecurring: (r: Recurring) => Promise<void>;
  removeRecurring: (id: string) => Promise<void>;
  /** Records one occurrence and moves the rule on, together. */
  recordRecurring: (r: Recurring, t: Transaction) => Promise<void>;
  saveTransaction: (t: Transaction) => Promise<void>;
  /** Adds many at once, for imports. */
  saveTransactions: (list: Transaction[]) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  saveAccount: (a: Account) => Promise<void>;
  saveCategory: (c: Category) => Promise<void>;
  setBase: (code: string) => Promise<void>;
}

export const StoreContext = createContext<Store | null>(null);

export function useLedger() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("No ledger provider");
  return store;
}
