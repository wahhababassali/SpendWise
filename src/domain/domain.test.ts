import { describe, expect, it } from "vitest";
import { budgetRows, goalStatus, periodRange, shortfalls, toCsv } from "./planning";
import { formatMoney, money, parseAmount, sum } from "./money";
import { type Account, type Rate, type Transaction, accountBalance, convert, netWorth, periodTotals, savingsRate } from "./ledger";

const usdGhs: Rate = { from: "USD", to: "GHS", value: "12.80", date: "2026-12-28", source: "sample" };
const accounts: Account[] = [
  { id: "w", name: "Wallet", kind: "Cash", currency: "GHS", openingMinor: 100_000 },
  { id: "b", name: "Bank", kind: "Bank", currency: "USD", openingMinor: 10_000 },
];
const transfer: Transaction = { id: "t", type: "transfer", date: "2026-12-10", note: "", accountId: "b", amountMinor: 5_000, toAccountId: "w", toAmountMinor: 64_000 };

describe("money", () => {
  it("respects 0, 2 and 3 decimal currencies", () => {
    expect(parseAmount("1,500", "JPY")).toBe(1500);
    expect(parseAmount("0.10", "GHS")).toBe(10);
    expect(parseAmount("1.234", "KWD")).toBe(1234);
    expect(formatMoney(money(1500, "JPY"))).toBe("JPY 1,500");
    expect(formatMoney(money(-5, "KWD"))).toBe("−KWD 0.005");
  });
  it("rejects ambiguous or over-precise input instead of rounding", () => {
    for (const bad of ["1.5", "1,50", "-3", "1e3", ""]) expect(parseAmount(bad, "JPY")).toBeNull();
    expect(parseAmount("1.005", "GHS")).toBeNull();
    expect(parseAmount("99999999999999999999", "GHS")).toBeNull();
  });
  it("never adds different currencies", () => {
    expect(() => sum([money(1, "USD")], "GHS")).toThrow();
  });
});

describe("ledger", () => {
  it("converts with half-even rounding across decimal places", () => {
    const rate = { ...usdGhs, to: "JPY", value: "150" };
    expect(convert(money(1, "USD"), "JPY", rate)?.minor).toBe(2); // 1.5 yen
    expect(convert(money(3, "USD"), "JPY", rate)?.minor).toBe(4); // 4.5 yen
  });
  it("returns null when a rate is missing or mismatched", () => {
    expect(convert(money(100, "EUR"), "GHS", undefined)).toBeNull();
    expect(convert(money(100, "EUR"), "GHS", usdGhs)).toBeNull();
  });
  it("moves a transfer between balances without creating income or expense", () => {
    expect(accountBalance(accounts[0], [transfer]).minor).toBe(164_000);
    expect(accountBalance(accounts[1], [transfer]).minor).toBe(5_000);
    const totals = periodTotals([transfer], accounts, "GHS", "2026-12-01", "2026-12-31");
    expect([totals.income, totals.expense]).toEqual([0, 0]);
  });
  it("lists unconvertible accounts instead of adding them", () => {
    const result = netWorth(accounts, [], "GHS", []);
    expect(result.total.minor).toBe(100_000);
    expect(result.excluded).toHaveLength(1);
  });
  it("uses the transaction's own rate snapshot", () => {
    const tx: Transaction = { id: "e", type: "expense", date: "2026-12-05", note: "", accountId: "b", amountMinor: 1_000, category: "Food", rate: { ...usdGhs, value: "12" } };
    expect(periodTotals([tx], accounts, "GHS", "2026-12-01", "2026-12-31").expense).toBe(12_000);
  });
  it("computes savings rate", () => {
    expect(savingsRate(485_000, 213_600)).toBe(560);
    expect(savingsRate(0, 100)).toBeNull();
  });
});

describe("planning", () => {
  it("compares equal periods and handles short months", () => {
    expect(periodRange("month", "2027-03-30")).toMatchObject({ from: "2027-03-01", to: "2027-03-30", prevFrom: "2027-02-01", prevTo: "2027-02-28" });
    expect(periodRange("last", "2027-01-15")).toMatchObject({ from: "2026-12-01", to: "2026-12-31", prevFrom: "2026-11-01", prevTo: "2026-11-30" });
    expect(periodRange("year", "2026-02-10")).toMatchObject({ from: "2026-01-01", prevFrom: "2025-01-01", prevTo: "2025-02-10" });
  });
  it("counts budgets only in their own currency", () => {
    const { rows, stale } = budgetRows(
      [{ category: "food", limitMinor: 100, currency: "GHS" }, { category: "total", limitMinor: 500, currency: "GHS" }, { category: "fun", limitMinor: 10, currency: "USD" }],
      new Map([["food", 90]]), 200, "GHS",
    );
    expect(rows.map((r) => [r.category, r.spent])).toEqual([["total", 200], ["food", 90]]);
    expect(stale.map((b) => b.category)).toEqual(["fun"]);
  });
  it("works out goal progress and shortfalls", () => {
    const goal = { id: "g", name: "G", accountId: "a", targetMinor: 1000, savedMinor: 100, targetDate: "2027-03-31" };
    expect(goalStatus(goal, "2026-12-28")).toEqual({ remaining: 900, percent: 10, overdue: false, monthly: 300 });
    expect(goalStatus(goal, "2027-04-01").overdue).toBe(true);
    const account = { id: "a", name: "A", kind: "Cash" as const, currency: "GHS", openingMinor: 50 };
    expect(shortfalls([goal], [account], [])).toHaveLength(1);
  });
  it("exports originals and neutralises formulas", () => {
    const csv = toCsv(
      [{ id: "1", type: "expense", date: "2026-12-01", note: '=HYPERLINK("x")', accountId: "a", amountMinor: 1200, category: "c" }],
      [{ id: "a", name: "Bank", kind: "Bank", currency: "USD", openingMinor: 0 }],
      [{ id: "c", name: "Other" }], "GHS",
    );
    const line = csv.split("\r\n")[1];
    expect(line).toContain(`"'=HYPERLINK(""x"")"`);
    expect(line).toContain('"USD","12.00"');
    expect(line.endsWith('"","","",""')).toBe(true);
  });
});
