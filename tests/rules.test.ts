// Needs the Firestore emulator: npm run test:rules
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, type Firestore } from "firebase/firestore";

let env: RulesTestEnvironment;
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;

const account = { name: "Wallet", kind: "Cash", currency: "GHS", openingMinor: 0, archived: false };
const expense = { type: "expense", date: "2026-12-28", note: "", accountId: "a1", amountMinor: 500, category: "food", version: 1 };

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-spendwise", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, "users/alice"), { baseCurrency: "GHS" });
    await setDoc(doc(db, "users/alice/accounts/a1"), account);
    await setDoc(doc(db, "users/alice/accounts/a2"), { ...account, name: "Bank" });
    await setDoc(doc(db, "users/alice/categories/food"), { name: "Food", type: "expense", archived: false });
    await setDoc(doc(db, "users/alice/transactions/t1"), expense);
  });
});

describe("isolation between users", () => {
  const paths = ["users/alice", "users/alice/accounts/a1", "users/alice/categories/food", "users/alice/transactions/t1"];
  it("lets the owner read", async () => {
    for (const path of paths) await assertSucceeds(getDoc(doc(as("alice"), path)));
  });
  it("refuses another user and signed-out visitors", async () => {
    const stranger = env.unauthenticatedContext().firestore() as unknown as Firestore;
    for (const path of paths) {
      await assertFails(getDoc(doc(as("mallory"), path)));
      await assertFails(getDoc(doc(stranger, path)));
    }
    await assertFails(setDoc(doc(as("mallory"), "users/alice/transactions/t2"), expense));
    await assertFails(deleteDoc(doc(as("mallory"), "users/alice/transactions/t1")));
  });
});

describe("validation", () => {
  const write = (id: string, data: object) => setDoc(doc(as("alice"), `users/alice/transactions/${id}`), data);
  it("accepts a valid expense and an edit with the next version", async () => {
    await assertSucceeds(write("t2", expense));
    await assertSucceeds(write("t1", { ...expense, amountMinor: 900, version: 2 }));
  });
  it("refuses a replayed create", async () => {
    await assertFails(write("t1", expense));
  });
  it("refuses bad amounts, extra fields and unknown references", async () => {
    for (const bad of [{ amountMinor: -1 }, { amountMinor: 1.5 }, { ownerId: "bob" }, { accountId: "nope" }, { category: "nope" }, { type: "income" }]) {
      await assertFails(write("t3", { ...expense, ...bad }));
    }
  });
  it("requires equal amounts for a same-currency transfer", async () => {
    const transfer = { type: "transfer", date: "2026-12-28", note: "", accountId: "a1", toAccountId: "a2", amountMinor: 100, toAmountMinor: 100, version: 1 };
    await assertSucceeds(write("x1", transfer));
    await assertFails(write("x2", { ...transfer, toAmountMinor: 200 }));
    await assertFails(write("x3", { ...transfer, toAccountId: "a1" }));
  });
  it("fixes an account's currency and forbids deleting it", async () => {
    await assertFails(setDoc(doc(as("alice"), "users/alice/accounts/a1"), { ...account, currency: "USD" }));
    await assertFails(deleteDoc(doc(as("alice"), "users/alice/accounts/a1")));
  });
});

describe("rate snapshots, budgets and goals", () => {
  const rate = { from: "USD", to: "GHS", value: "12.80", date: "2026-12-28", source: "Entered by you" };
  const write = (path: string, data: object) => setDoc(doc(as("alice"), `users/alice/${path}`), data);
  beforeEach(() => env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, "users/alice/accounts/usd"), { ...account, currency: "USD" });
    await setDoc(doc(db, "users/alice/categories/pay"), { name: "Salary", type: "income", archived: false });
  }));
  it("accepts a matching snapshot and refuses a malformed one", async () => {
    const entry = { ...expense, accountId: "usd", rate };
    await assertSucceeds(write("transactions/r1", entry));
    for (const bad of [{ from: "EUR" }, { value: 12.8 }, { value: "-1" }, { source: "" }, { extra: true }]) {
      await assertFails(write("transactions/r2", { ...entry, rate: { ...rate, ...bad } }));
    }
  });
  it("limits budgets to expense categories and positive amounts", async () => {
    const budget = { limitMinor: 1000, currency: "GHS" };
    await assertSucceeds(write("budgets/food", budget));
    await assertSucceeds(write("budgets/total", budget));
    await assertFails(write("budgets/pay", budget));
    await assertFails(write("budgets/nope", budget));
    await assertFails(write("budgets/food", { ...budget, limitMinor: 0 }));
    await assertFails(setDoc(doc(as("mallory"), "users/alice/budgets/food"), budget));
  });
  it("requires a goal to sit in one of the owner's accounts", async () => {
    const goal = { name: "Trip", accountId: "a1", targetMinor: 1000, savedMinor: 0, targetDate: "" };
    await assertSucceeds(write("goals/g1", goal));
    await assertFails(write("goals/g2", { ...goal, accountId: "nope" }));
    await assertFails(write("goals/g3", { ...goal, savedMinor: -1 }));
    await assertFails(getDoc(doc(as("mallory"), "users/alice/goals/g1")));
  });
  it("accepts only well-formed recurring entries from their owner", async () => {
    const rule = { type: "expense", accountId: "a1", category: "food", amountMinor: 500, note: "Rent", every: "month", start: "2027-01-01", count: 0, paused: false };
    await assertSucceeds(write("recurring/x", rule));
    await assertSucceeds(write("recurring/x", { ...rule, count: 1 }));
    for (const bad of [{ type: "transfer" }, { category: "pay" }, { accountId: "nope" }, { amountMinor: 0 }, { every: "day" }, { count: -1 }, { extra: true }]) {
      await assertFails(write("recurring/y", { ...rule, ...bad }));
    }
    await assertFails(getDoc(doc(as("mallory"), "users/alice/recurring/x")));
    await assertFails(setDoc(doc(as("mallory"), "users/alice/recurring/z"), rule));
  });
  it("lets only the owner erase everything, and only after marking the account", async () => {
    const ref = (path: string, who = "alice") => doc(as(who), `users/alice${path}`);
    await assertFails(deleteDoc(ref("/accounts/a1")));
    await assertFails(deleteDoc(ref("/categories/food")));
    await assertFails(deleteDoc(ref("")));
    await assertFails(setDoc(ref("", "mallory"), { deleting: true }, { merge: true }));
    await assertSucceeds(setDoc(ref(""), { deleting: true }, { merge: true }));
    await assertFails(deleteDoc(ref("/accounts/a1", "mallory")));
    await assertSucceeds(deleteDoc(ref("/categories/food")));
    await assertSucceeds(deleteDoc(ref("/accounts/a1")));
    await assertSucceeds(deleteDoc(ref("")));
  });
  it("accepts a transfer's market rate only for the right currency pair", async () => {
    const move = { type: "transfer", date: "2026-12-28", note: "", accountId: "usd", toAccountId: "a1", amountMinor: 100, toAmountMinor: 1200, version: 1 };
    const rate = { from: "USD", to: "GHS", value: "12.80", date: "2026-12-28", source: "Entered by you" };
    await assertSucceeds(write("transactions/m1", { ...move, rate }));
    await assertFails(write("transactions/m2", { ...move, rate: { ...rate, to: "EUR" } }));
  });
});
