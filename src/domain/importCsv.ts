/** Reads a CSV into transactions. Nothing is guessed: unclear rows are reported and left out. */
import type { Transaction } from "./ledger";
import { parseAmount, type CurrencyCode } from "./money";

export const MAX_ROWS = 2000;

/** Quoted cells, doubled quotes, CRLF and a BOM. The delimiter is read from the header line. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const header = src.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].map((d) => [d, header.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

export const dateFormats = { iso: "Year-month-day", dmy: "Day/month/year", mdy: "Month/day/year" } as const;
export type DateFormat = keyof typeof dateFormats;

export function parseDate(value: string, format: DateFormat): string | null {
  const m = value.trim().match(/^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})$/);
  if (!m) return null;
  const [a, b, c] = [m[1], m[2], m[3]];
  const [y, mo, d] = format === "iso" ? [a, b, c] : format === "dmy" ? [c, b, a] : [c, a, b];
  if (y.length !== 4 || d.length > 2) return null;
  const date = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  const real = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(real.getTime()) && real.toISOString().startsWith(date) ? date : null;
}

/** The only format that reads every readable value, or null when more than one (or none) would. */
export function detectDateFormat(values: string[]): DateFormat | null {
  const all = Object.keys(dateFormats) as DateFormat[];
  const readable = values.filter((v) => all.some((f) => parseDate(v, f))); // junk rows don't decide
  const fits = all.filter((f) => readable.length && readable.every((v) => parseDate(v, f)));
  return fits.length === 1 ? fits[0] : null;
}

/** A dot marks decimals; commas only group thousands. "1,50" is refused rather than read as 150. */
export function parseSigned(value: string, currency: CurrencyCode): { minor: number; negative: boolean } | null {
  let text = value.trim();
  const negative = /^\(.*\)$/.test(text) || /^[-−]/.test(text);
  text = text.replace(/^\((.*)\)$/, "$1").replace(/^[-−+]\s*/, "");
  if (text.startsWith(currency)) text = text.slice(currency.length).trim();
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(text)) return null;
  const minor = parseAmount(text.replace(/,/g, ""), currency);
  return minor ? { minor, negative } : null;
}

/** Column indexes; -1 when the file has no such column. */
export interface Mapping { date: number; amount: number; note: number; category: number; type: number; currency: number }

export function guessMapping(header: string[]): Mapping {
  const find = (...names: string[]) => header.findIndex((h) => names.includes(h.trim().toLowerCase()));
  return {
    date: find("date", "transaction date", "posting date", "value date"),
    amount: find("amount", "value"),
    note: find("note", "description", "details", "memo", "narration", "payee"),
    category: find("category"),
    type: find("type"),
    currency: find("currency"),
  };
}

export interface ImportOptions {
  mapping: Mapping;
  format: DateFormat;
  accountId: string;
  currency: CurrencyCode;
  today: string;
  categories: { id: string; name: string; type: "income" | "expense"; archived?: boolean }[];
  fallback: { expense: string; income: string };
  existing: Transaction[];
  includeDuplicates: boolean;
}

const hash = (text: string) => {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};

export function buildImport(rows: string[][], o: ImportOptions) {
  const ready: Extract<Transaction, { type: "income" | "expense" }>[] = [];
  const problems: { line: number; reason: string }[] = [];
  let duplicates = 0;
  const seen = new Map<string, number>();
  const taken = new Set(o.existing.map((t) => t.id));
  // How many matching entries are already in the ledger.
  const have = new Map<string, number>();
  for (const t of o.existing) {
    if (t.type === "transfer" || t.accountId !== o.accountId) continue;
    const key = `${t.date}|${t.type}|${t.amountMinor}`;
    have.set(key, (have.get(key) ?? 0) + 1);
  }

  rows.forEach((row, i) => {
    const at = (index: number) => (index < 0 ? "" : (row[index] ?? "").trim());
    const skip = (reason: string) => problems.push({ line: i + 2, reason }); // line 1 is the header
    const kind = at(o.mapping.type).toLowerCase();
    if (kind === "transfer") return skip("Transfers aren't imported. Add it by hand.");
    const code = at(o.mapping.currency).toUpperCase();
    if (code && code !== o.currency) return skip(`It is in ${code}, but the account is in ${o.currency}.`);
    const date = parseDate(at(o.mapping.date), o.format);
    if (!date) return skip("Date not understood.");
    if (date > o.today) return skip("Date is in the future.");
    const amount = parseSigned(at(o.mapping.amount), o.currency);
    if (!amount) return skip("Amount not understood, or zero.");
    const type = ["income", "credit"].includes(kind) ? "income" : ["expense", "debit"].includes(kind) || amount.negative ? "expense" : "income";

    // Our own export protects formula-like text with a leading quote mark.
    const note = at(o.mapping.note).replace(/^'(?=[=+\-@])/, "").slice(0, 120);
    const match = `${date}|${type}|${amount.minor}`;
    const identity = `${o.accountId}|${match}|${note}`;
    const nth = seen.get(identity) ?? 0;
    seen.set(identity, nth + 1);
    const id = `i-${hash(identity)}-${nth}`;
    const already = (have.get(match) ?? 0) > 0;
    if (already) have.set(match, have.get(match)! - 1);
    // An entry with this id is never overwritten.
    if (taken.has(id) || (already && !o.includeDuplicates)) { duplicates++; return; }

    const name = at(o.mapping.category).toLowerCase();
    const category = o.categories.find((c) => c.type === type && !c.archived && c.name.toLowerCase() === name)?.id ?? o.fallback[type];
    ready.push({ id, type, date, note, accountId: o.accountId, amountMinor: amount.minor, category, version: 1 });
  });
  return { ready, problems, duplicates };
}

/** Database rules may look up only so many documents per batch, so limit categories as well as size. */
export function batches<T extends { category: string }>(list: T[], size = 400, categories = 15): T[][] {
  const out: T[][] = [];
  let seen = new Set<string>();
  for (const item of [...list].sort((a, b) => a.category.localeCompare(b.category))) {
    const last = out[out.length - 1];
    if (!last || last.length >= size || (!seen.has(item.category) && seen.size >= categories)) {
      out.push([item]);
      seen = new Set([item.category]);
    } else {
      last.push(item);
      seen.add(item.category);
    }
  }
  return out;
}
