import { describe, expect, it } from "vitest";
import { crossRate, feeReport, invertRate, transferCost } from "./fees";
import type { Account, Rate, Transaction } from "./ledger";

const usd: Rate = { from: "USD", to: "GHS", value: "12.80", date: "2026-12-28", source: "x" };
const eur: Rate = { from: "EUR", to: "GHS", value: "16", date: "2026-12-28", source: "x" };
const accounts: Account[] = [
  { id: "d", name: "Dollars", kind: "Bank", currency: "USD", openingMinor: 0 },
  { id: "c", name: "Cedis", kind: "Cash", currency: "GHS", openingMinor: 0 },
];
const move = (id: string, amountMinor: number, toAmountMinor: number, rate?: Rate): Transaction =>
  ({ id, type: "transfer", date: "2026-12-01", note: "", accountId: "d", toAccountId: "c", amountMinor, toAmountMinor, rate });

describe("transfer costs", () => {
  it("builds cross rates and refuses to guess", () => {
    expect(crossRate("USD", "GHS", "GHS", [usd])?.value).toBe("12.8");
    expect(crossRate("GHS", "USD", "GHS", [usd])?.value).toBe("0.078125");
    expect(crossRate("USD", "EUR", "GHS", [usd, eur])?.value).toBe("0.8");
    expect(crossRate("USD", "EUR", "GHS", [usd])).toBeNull();
    expect(invertRate("12.80")).toBe("0.078125");
  });
  it("measures the gap between expected and received", () => {
    expect(transferCost(5000, 62500, usd)).toEqual({ expected: 64000, cost: 1500, tenths: 23 });
    expect(transferCost(5000, 65000, usd)?.cost).toBe(-1000);
  });
  it("weights routes by size and lists transfers without a rate", () => {
    const out = feeReport([move("a", 100000, 1216000, usd), move("b", 100, 1280, usd), move("c", 100, 1280)], accounts, "GHS", [usd]);
    expect(out.total).toBe(64000);
    expect(out.routes).toMatchObject([{ count: 2, tenths: 50 }]);
    expect(out.missing.map((m) => m.t.id)).toEqual(["c"]);
  });
});
