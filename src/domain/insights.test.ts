import { describe, expect, it } from "vitest";
import { forecast, repeats, unusual } from "./insights";
import type { Account, Transaction } from "./ledger";

const accounts: Account[] = [{ id: "w", name: "Cash", kind: "Cash", currency: "GHS", openingMinor: 0 }];
const spend = (date: string, amountMinor: number, note = "", category = "food"): Transaction =>
  ({ id: `${date}${note}${amountMinor}`, type: "expense", date, note, accountId: "w", amountMinor, category });

describe("smart insights", () => {
  it("forecasts from what usually happens later in the month", () => {
    const list = [spend("2026-11-05", 1000), spend("2026-11-25", 4000), spend("2026-12-03", 1500)];
    expect(forecast(list, accounts, "GHS", [], "2026-12-10")).toMatchObject({ spent: 1500, expected: 5500, months: 1 });
  });
  it("uses the pace only without history, and waits a week", () => {
    expect(forecast([spend("2026-12-02", 1000)], accounts, "GHS", [], "2026-12-03")).toBeNull();
    expect(forecast([spend("2026-12-02", 1000)], accounts, "GHS", [], "2026-12-10")?.expected).toBe(3100);
  });
  it("flags only clear outliers with enough history", () => {
    const usual = [spend("2026-10-01", 100), spend("2026-10-08", 120), spend("2026-10-15", 110)];
    expect(unusual([...usual, spend("2026-12-01", 300)], accounts, "GHS", "2026-12-10")).toMatchObject([{ value: 300, usual: 110, times: 2.7 }]);
    expect(unusual([...usual, spend("2026-12-01", 200)], accounts, "GHS", "2026-12-10")).toEqual([]);
    expect(unusual([usual[0], spend("2026-12-01", 900)], accounts, "GHS", "2026-12-10")).toEqual([]);
  });
  it("spots monthly payments, and ignores irregular, stopped or already saved ones", () => {
    const list = ["2026-09-30", "2026-10-31", "2026-11-30"].map((d) => spend(d, 500, "Netflix"));
    expect(repeats(list, [], "2026-12-10")).toMatchObject([{ every: "month", count: 3, next: "2026-12-30" }]);
    expect(repeats(list, [], "2027-03-01")).toEqual([]);
    expect(repeats(list.slice(1), [], "2026-12-10")).toEqual([]);
    expect(repeats([...list.slice(0, 2), spend("2026-11-03", 500, "Netflix")], [], "2026-11-10")).toEqual([]);
    const saved = { id: "r", type: "expense" as const, accountId: "w", category: "food", amountMinor: 500, note: "netflix", every: "month" as const, start: "2026-12-30", count: 0 };
    expect(repeats(list, [saved], "2026-12-10")).toEqual([]);
  });
});
