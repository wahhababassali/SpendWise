import { describe, expect, it } from "vitest";
import { batches, buildImport, detectDateFormat, guessMapping, parseCsv, parseDate, parseSigned, type ImportOptions } from "./importCsv";
import { toCsv } from "./planning";

const categories = [
  { id: "food", name: "Food", type: "expense" as const },
  { id: "other", name: "Other", type: "expense" as const },
  { id: "pay", name: "Salary", type: "income" as const },
];
const run = (csv: string, more: Partial<ImportOptions> = {}) => {
  const [header, ...rows] = parseCsv(csv);
  return buildImport(rows, {
    mapping: guessMapping(header), format: "iso", accountId: "w", currency: "GHS", today: "2026-12-29",
    categories, fallback: { expense: "other", income: "pay" }, existing: [], includeDuplicates: false, ...more,
  });
};

describe("CSV import", () => {
  it("reads quotes, semicolons and a BOM", () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;y";"say ""hi"""\n\n')).toEqual([["a", "b"], ["x;y", 'say "hi"']]);
  });
  it("asks when a date could be read two ways", () => {
    expect(detectDateFormat(["03/04/2026"])).toBeNull();
    expect(detectDateFormat(["03/04/2026", "25/04/2026"])).toBe("dmy");
    expect(detectDateFormat(["25/04/2026", "Total"])).toBe("dmy");
    expect(parseDate("31/02/2026", "dmy")).toBeNull();
  });
  it("refuses amounts it could misread", () => {
    expect(parseSigned("1,50", "GHS")).toBeNull();
    expect(parseSigned("-1,250.50", "GHS")).toEqual({ minor: 125050, negative: true });
    expect(parseSigned("(20)", "GHS")).toEqual({ minor: 2000, negative: true });
    expect(parseSigned("10.5", "JPY")).toBeNull();
    expect(parseSigned("0", "GHS")).toBeNull();
  });
  it("uses the sign for direction and reports bad rows", () => {
    const out = run("Date,Amount,Description,Category\n2026-12-01,-20,Lunch,food\n2026-12-02,100,Pay,\n2027-01-01,5,Later,\nnope,5,x,");
    expect(out.ready.map((t) => [t.type, t.category, t.amountMinor])).toEqual([["expense", "food", 2000], ["income", "pay", 10000]]);
    expect(out.problems.map((p) => p.line)).toEqual([4, 5]);
  });
  it("skips what is already there, including a second import of the same file", () => {
    const csv = "Date,Amount,Description\n2026-12-01,-20,Lunch\n2026-12-01,-20,Lunch";
    const first = run(csv);
    expect(new Set(first.ready.map((t) => t.id)).size).toBe(2);
    expect(run(csv, { existing: first.ready })).toMatchObject({ ready: [], duplicates: 2 });
    expect(run(csv, { existing: first.ready, includeDuplicates: true }).ready).toEqual([]);
    expect(run(csv, { existing: [{ ...first.ready[0], id: "typed" }] }).ready).toHaveLength(1);
  });
  it("reads SpendWise's own export back", () => {
    const account = { id: "w", name: "Wallet", kind: "Cash" as const, currency: "GHS", openingMinor: 0 };
    const csv = toCsv([{ id: "t", type: "expense", date: "2026-12-01", note: "=SUM(A1)", accountId: "w", amountMinor: 123456, category: "food" }], [account], categories, "GHS");
    expect(run(csv).ready[0]).toMatchObject({ type: "expense", category: "food", amountMinor: 123456, note: "=SUM(A1)" });
  });
  it("keeps batches within the lookup limit", () => {
    const list = Array.from({ length: 40 }, (_, i) => ({ category: `c${i % 20}` }));
    const out = batches(list, 400, 15);
    expect(out.flat()).toHaveLength(40);
    expect(out.every((b) => new Set(b.map((x) => x.category)).size <= 15)).toBe(true);
  });
});
