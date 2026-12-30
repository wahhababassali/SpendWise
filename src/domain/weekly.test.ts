import { describe, expect, it } from "vitest";
import { mondayOf, weeklySummary } from "./weekly";
import type { Account, Transaction } from "./ledger";

const accounts: Account[] = [{ id: "w", name: "Cash", kind: "Cash", currency: "GHS", openingMinor: 0 }];
const spend = (id: string, date: string, amountMinor: number, category = "food"): Transaction =>
  ({ id, type: "expense", date, note: id, accountId: "w", amountMinor, category });

describe("weekly summary", () => {
  it("starts weeks on Monday, across years", () => {
    expect(mondayOf("2026-12-30")).toBe("2026-12-28");
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
    expect(mondayOf("2026-12-28")).toBe("2026-12-28");
  });
  it("compares a running week with the same days only", () => {
    const list = [spend("a", "2026-12-28", 500), spend("b", "2026-12-21", 200), spend("late", "2026-12-27", 9000), spend("c", "2026-12-29", 100, "bus")];
    const s = weeklySummary(list, accounts, "GHS", "2026-12-30");
    expect([s.partial, s.totals.expense, s.before.expense]).toEqual([true, 600, 200]);
    expect(s.categories).toEqual([{ id: "food", value: 500, change: 300 }, { id: "bus", value: 100, change: 100 }]);
    expect(s.biggest?.t.id).toBe("a");
    expect(weeklySummary(list, accounts, "GHS", "2026-12-30", 1).totals.expense).toBe(9200);
  });
});
