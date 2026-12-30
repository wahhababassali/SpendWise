import { describe, expect, it } from "vitest";
import { dueBy, occurrence, toTransaction, type Recurring } from "./recurring";

const rule: Recurring = { id: "a", type: "expense", accountId: "w", category: "c", amountMinor: 500, note: "Rent", every: "month", start: "2027-01-31", count: 0 };

describe("recurring entries", () => {
  it("keeps the day of month after a short month", () => {
    expect([0, 1, 2, 3].map((n) => occurrence("2027-01-31", "month", n))).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  it("handles weeks across a year end and leap days", () => {
    expect(occurrence("2026-12-28", "week", 1)).toBe("2027-01-04");
    expect(occurrence("2028-02-29", "year", 1)).toBe("2029-02-28");
    expect(occurrence("2028-02-29", "year", 4)).toBe("2032-02-29");
  });
  it("lists only active rules that have come due", () => {
    expect(dueBy([rule], "2027-01-30")).toEqual([]);
    expect(dueBy([rule], "2027-03-01").map((d) => d.date)).toEqual(["2027-01-31"]);
    expect(dueBy([{ ...rule, paused: true }], "2027-03-01")).toEqual([]);
    expect(dueBy([{ ...rule, count: 1 }], "2027-02-28").map((d) => d.date)).toEqual(["2027-02-28"]);
  });
  it("gives each occurrence one stable id", () => {
    expect(toTransaction(rule, "2027-01-31").id).toBe(toTransaction({ ...rule }, "2027-01-31").id);
  });
});
