/**
 * Records live under users/{uid}/. Balances are derived from transactions, never stored,
 * so they cannot drift from the records.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { collection, deleteDoc, doc, onSnapshot, setDoc, writeBatch } from "firebase/firestore";
import { batches } from "../domain/importCsv";
import type { Recurring } from "../domain/recurring";
import type { Account, Budget, Goal, Transaction } from "../domain/ledger";
import { services } from "./firebase";
import { useLatestRates } from "./rates";
import { useOnline } from "../pwa";
import { StoreContext, type Category, type Store } from "./store";

const db = () => services!.db;

export const starterCategories: Omit<Category, "id">[] = [
  ...["Food and dining", "Transport", "Bills and utilities", "Shopping", "Health", "Other"].map((name) => ({ name, type: "expense" as const })),
  ...["Salary", "Freelance", "Other income"].map((name) => ({ name, type: "income" as const })),
];

const accountData = ({ name, kind, currency, openingMinor, archived }: Account) =>
  ({ name, kind, currency, openingMinor, archived: !!archived });

/** Explicit fields only: the rules reject anything extra, and a rate only on foreign entries. */
export function transactionData(t: Transaction) {
  const common = { type: t.type, date: t.date, note: t.note, accountId: t.accountId, amountMinor: t.amountMinor, version: t.version ?? 1 };
  const rate = t.rate && { rate: { from: t.rate.from, to: t.rate.to, value: t.rate.value, date: t.rate.date, source: t.rate.source } };
  return t.type === "transfer"
    ? { ...common, toAccountId: t.toAccountId, toAmountMinor: t.toAmountMinor, ...rate }
    : { ...common, category: t.category, ...rate };
}

const recurringData = ({ type, accountId, category, amountMinor, note, every, start, count, paused }: Recurring) =>
  ({ type, accountId, category, amountMinor, note, every, start, count, paused: !!paused });

/** Writes the profile, first account and starter categories together, or not at all. */
export async function completeOnboarding(uid: string, base: string, account: Omit<Account, "id">) {
  const batch = writeBatch(db());
  batch.set(doc(db(), "users", uid), { baseCurrency: base });
  batch.set(doc(collection(db(), "users", uid, "accounts")), accountData({ ...account, id: "" }));
  for (const c of starterCategories) batch.set(doc(collection(db(), "users", uid, "categories")), { ...c, archived: false });
  await batch.commit();
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

interface Data {
  base?: string | null;
  deleting?: boolean;
  accounts?: Account[];
  categories?: Category[];
  transactions?: Transaction[];
  budgets?: Budget[];
  goals?: Goal[];
  recurring?: Recurring[];
}

function Loading() {
  const online = useOnline();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="auth" role="status">
      <p>Loading your records…</p>
      {!online && <p>You're offline. Your records load when you reconnect.</p>}
      {online && slow && <p>This is taking longer than usual. Check your connection, then reload the page.</p>}
    </div>
  );
}

export function FirestoreLedger({ uid, onboarding, children }: { uid: string; onboarding: ReactNode; children: ReactNode }) {
  const [data, setData] = useState<Data>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const fail = () => setFailed(true);
    const list = (name: "accounts" | "categories" | "transactions" | "budgets" | "goals" | "recurring") =>
      onSnapshot(collection(db(), "users", uid, name), (snap) => {
        // A budget's document id is the category it limits.
        const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id, ...(name === "budgets" && { category: d.id }) }));
        setData((all) => ({ ...all, [name]: rows }));
      }, fail);
    const stop = [
      onSnapshot(doc(db(), "users", uid), { includeMetadataChanges: true }, (snap) => {
        // Only the server can say a profile is missing. A cold cache would send a returning user to onboarding.
        if (!snap.exists() && snap.metadata.fromCache) return;
        setData((all) => ({ ...all, base: snap.exists() ? (snap.data().baseCurrency as string) : null, deleting: snap.data()?.deleting === true }));
      }, fail),
      list("accounts"), list("categories"), list("transactions"), list("budgets"), list("goals"), list("recurring"),
    ];
    return () => stop.forEach((unsubscribe) => unsubscribe());
  }, [uid]);

  const { base, accounts, categories, transactions, budgets, goals, recurring } = data;
  const rates = useLatestRates(accounts ?? [], base);

  if (failed) {
    return (
      <div className="auth" role="alert">
        <h1>Couldn't load your records</h1>
        <p>Nothing was changed. Check your connection and try again.</p>
        <button className="btn" onClick={() => location.reload()}>Try again</button>
      </div>
    );
  }
  // A deletion that was interrupted must be finished, not used.
  if (data.deleting) return <Navigate to="/delete-account" replace />;
  if (base === null) return <>{onboarding}</>;
  if (!base || !accounts || !categories || !transactions || !budgets || !goals || !recurring) return <Loading />;

  // Refuse rather than queue: a queued write lives only in memory and would vanish on reload.
  const write = (run: () => Promise<void>) => (navigator.onLine ? run() : Promise.reject(new Error("offline")));
  const at = (name: string, id: string) => doc(db(), "users", uid, name, id);
  const store: Store = {
    root: "/app",
    base,
    today: today(),
    accounts: [...accounts].sort((a, b) => a.name.localeCompare(b.name)),
    categories: [...categories].sort((a, b) => a.name.localeCompare(b.name)),
    transactions,
    budgets,
    goals: [...goals].sort((a, b) => a.name.localeCompare(b.name)),
    recurring,
    saveRecurring: (r) => write(() => setDoc(at("recurring", r.id), recurringData(r))),
    removeRecurring: (id) => write(() => deleteDoc(at("recurring", id))),
    // One batch: if the entry already exists the rules refuse it, and the rule does not move.
    recordRecurring: (r, t) => write(() => {
      const batch = writeBatch(db());
      batch.set(at("transactions", t.id), transactionData(t));
      batch.set(at("recurring", r.id), recurringData({ ...r, count: r.count + 1 }));
      return batch.commit();
    }),
    latestRates: rates.latest,
    rateNote: rates.note,
    saveBudget: (b) => setDoc(at("budgets", b.category), { limitMinor: b.limitMinor, currency: b.currency }),
    removeBudget: (category) => deleteDoc(at("budgets", category)),
    saveGoal: (g) => setDoc(at("goals", g.id), {
      name: g.name, accountId: g.accountId, targetMinor: g.targetMinor, savedMinor: g.savedMinor, targetDate: g.targetDate ?? "",
    }),
    removeGoal: (id) => deleteDoc(at("goals", id)),
    saveTransaction: (t) => write(() => setDoc(at("transactions", t.id), transactionData(t))),
    saveTransactions: (list) => write(async () => {
      const entries = list.filter((t) => t.type !== "transfer");
      for (const group of batches(entries)) {
        const batch = writeBatch(db());
        group.forEach((t) => batch.set(at("transactions", t.id), transactionData(t)));
        await batch.commit();
      }
    }),
    removeTransaction: (id) => write(() => deleteDoc(at("transactions", id))),
    saveAccount: (a) => write(() => setDoc(at("accounts", a.id), accountData(a))),
    saveCategory: (c) => write(() => setDoc(at("categories", c.id), { name: c.name, type: c.type, archived: !!c.archived })),
    setBase: (code) => write(() => setDoc(doc(db(), "users", uid), { baseCurrency: code })),
  };
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
