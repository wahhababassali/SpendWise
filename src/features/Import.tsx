import { useState } from "react";
import { Link } from "react-router-dom";
import { useLedger } from "../data/store";
import { buildImport, dateFormats, detectDateFormat, guessMapping, MAX_ROWS, parseCsv, type DateFormat, type Mapping } from "../domain/importCsv";
import { formatMoney, money } from "../domain/money";
import { shortDate } from "../design/ui";

const columns: [keyof Mapping, string, boolean][] = [
  ["date", "Date column", true], ["amount", "Amount column", true], ["note", "Description column", false],
  ["category", "Category column", false], ["type", "Type column", false], ["currency", "Currency column", false],
];

export function ImportPage() {
  const { root, accounts, categories, transactions, today, base, saveTransactions, removeTransaction } = useLedger();
  const usable = accounts.filter((a) => !a.archived);
  const [file, setFile] = useState<{ name: string; header: string[]; rows: string[][] } | null>(null);
  const [mapping, setMapping] = useState<Mapping | null>(null);
  const [format, setFormat] = useState<DateFormat | "">("");
  const [accountId, setAccount] = useState(usable[0]?.id ?? "");
  const pick = (type: "expense" | "income") => {
    const list = categories.filter((c) => c.type === type && !c.archived);
    return (list.find((c) => c.name.startsWith("Other")) ?? list[0])?.id ?? "";
  };
  const [fallback, setFallback] = useState(() => ({ expense: pick("expense"), income: pick("income") }));
  const [includeDuplicates, setInclude] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[] | null>(null);
  const account = usable.find((a) => a.id === accountId);

  async function read(chosen?: File) {
    setFile(null); setDone(null); setMessage("");
    if (!chosen) return;
    if (chosen.size > 1_000_000) return setMessage("That file is over 1 MB. Split it into smaller files.");
    const [header, ...rows] = parseCsv(await chosen.text());
    if (!header || !rows.length) return setMessage("That file has no rows under its header line.");
    if (rows.length > MAX_ROWS) return setMessage(`That file has more than ${MAX_ROWS} rows. Split it into smaller files.`);
    const guess = guessMapping(header);
    setFile({ name: chosen.name, header, rows });
    setMapping(guess);
    setFormat(detectDateFormat(rows.map((r) => r[guess.date] ?? "")) ?? "");
  }

  const ready = file && mapping && format && account && mapping.date >= 0 && mapping.amount >= 0;
  const result = ready
    ? buildImport(file.rows, { mapping, format, accountId, currency: account.currency, today, categories, fallback, existing: transactions, includeDuplicates })
    : null;

  async function run() {
    if (!result?.ready.length) return;
    const list = result.ready;
    setBusy(true); setMessage("");
    try {
      await saveTransactions(list);
      setDone(list.map((t) => t.id));
      setFile(null);
    } catch {
      setMessage("The import didn't finish. Import the same file again: rows already saved are skipped.");
    }
    setBusy(false);
  }
  function undo() {
    const ids = done!;
    setDone(null);
    setMessage("Import undone.");
    Promise.all(ids.map(removeTransaction)).catch(() => setMessage("Some entries couldn't be removed. Check Transactions."));
  }

  if (!usable.length) return <><h1>Import CSV</h1><div className="card"><p>Add an account first.</p></div></>;
  return (
    <>
      <h1>Import CSV</h1>
      <p className="muted">Bring in past spending from your bank or a spreadsheet. The file is read on your device, and you check it before anything is saved.</p>
      {done && (
        <section className="card" role="status">
          <h2>{done.length} {done.length === 1 ? "entry" : "entries"} imported</h2>
          <div className="stack">
            <Link className="btn wide" to={`${root}/transactions`}>View transactions</Link>
            <button className="btn secondary wide" onClick={undo}>Undo import</button>
          </div>
        </section>
      )}
      <section className="card">
        <div className="field">
          <label htmlFor="csv-file">CSV file</label>
          <input id="csv-file" type="file" accept=".csv,text/csv" className="input" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
          {file && <span className="muted small">{file.name}, {file.rows.length} rows</span>}
        </div>
        <div className="field">
          <label htmlFor="csv-account">Import into</label>
          <select id="csv-account" className="input" value={accountId} onChange={(e) => setAccount(e.target.value)}>
            {usable.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
          </select>
        </div>
        <p role="status">{message}</p>
      </section>

      {file && mapping && (
        <section className="card">
          <h2>Match the columns</h2>
          {columns.map(([key, label, required]) => (
            <div className="field" key={key}>
              <label htmlFor={`col-${key}`}>{label}{required ? "" : " (optional)"}</label>
              <select id={`col-${key}`} className="input" value={mapping[key]} onChange={(e) => setMapping({ ...mapping, [key]: Number(e.target.value) })}>
                <option value={-1}>{required ? "Choose" : "None"}</option>
                {file.header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
              </select>
            </div>
          ))}
          <div className="field">
            <label htmlFor="csv-format">Date order</label>
            <select id="csv-format" className="input" value={format} onChange={(e) => setFormat(e.target.value as DateFormat)}>
              <option value="">Choose</option>
              {Object.entries(dateFormats).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          {mapping.type < 0 && <p className="muted small">With no type column, amounts with a minus sign are expenses and the rest are income. Check the preview.</p>}
          {(["expense", "income"] as const).map((type) => (
            <div className="field" key={type}>
              <label htmlFor={`fallback-${type}`}>Category for other {type === "expense" ? "expenses" : "income"}</label>
              <select id={`fallback-${type}`} className="input" value={fallback[type]} onChange={(e) => setFallback({ ...fallback, [type]: e.target.value })}>
                {categories.filter((c) => c.type === type && !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          ))}
        </section>
      )}

      {file && !result && <div className="card"><p>Choose the date column, amount column and date order to see a preview.</p></div>}
      {result && account && (
        <section className="card">
          <h2>Preview</h2>
          <p>
            <strong>{result.ready.length} to import</strong>
            {result.duplicates > 0 && `, ${result.duplicates} already there`}
            {result.problems.length > 0 && `, ${result.problems.length} can't be read`}.
          </p>
          <label className="check">
            <input type="checkbox" checked={includeDuplicates} onChange={(e) => setInclude(e.target.checked)} />
            Also import rows that match an entry with the same date and amount
          </label>
          <ul className="rows">
            {result.ready.slice(0, 6).map((t) => (
              <li className="row" key={t.id}>
                <span className="grow"><strong>{t.note || "No description"}</strong><span className="meta">{shortDate(t.date)} {t.date.slice(0, 4)}, {categories.find((c) => c.id === t.category)?.name}</span></span>
                <strong>{t.type === "income" ? "+" : "−"}{formatMoney(money(t.amountMinor, account.currency))}</strong>
              </li>
            ))}
          </ul>
          {result.ready.length > 6 && <p className="muted small">And {result.ready.length - 6} more.</p>}
          {result.problems.length > 0 && (
            <details>
              <summary>Rows left out</summary>
              <ul>{result.problems.slice(0, 50).map((p) => <li key={p.line}>Row {p.line}: {p.reason}</li>)}</ul>
            </details>
          )}
          {account.currency !== base && <p className="warning small">These are in {account.currency}. They show as rate pending until you add rates, and stay out of totals.</p>}
          <button className="btn wide" disabled={busy || !result.ready.length} onClick={run}>{busy ? "Importing… keep this page open" : `Import ${result.ready.length}`}</button>
        </section>
      )}
    </>
  );
}
