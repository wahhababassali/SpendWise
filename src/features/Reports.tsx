import { useState } from "react";
import { useLedger } from "../data/store";
import { periodTotals } from "../domain/ledger";
import { toCsv } from "../domain/planning";
import { formatMoney, money } from "../domain/money";
import { newestFirst } from "./Dashboard";
import { TransactionRow } from "./TransactionRow";

export function Reports() {
  const { transactions, accounts, categories, base, today } = useLedger();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [status, setStatus] = useState("");
  const invalid = !from || !to || from > to;
  const rows = invalid ? [] : newestFirst(transactions.filter((t) => t.date >= from && t.date <= to));
  const totals = periodTotals(rows, accounts, base, from, to);
  const show = (minor: number) => formatMoney(money(minor, base));
  const csv = () => toCsv([...rows].reverse(), accounts, categories, base);

  const download = () => {
    // The byte-order mark lets spreadsheet apps read non-Latin notes correctly.
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["\uFEFF", csv()], { type: "text/csv;charset=utf-8" }));
    link.download = `spendwise-${from}-to-${to}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setStatus("Export started.");
  };
  const copy = () =>
    navigator.clipboard.writeText(csv()).then(() => setStatus("CSV copied."), () => setStatus("Copying was blocked by the browser."));

  return (
    <>
      <h1>Reports</h1>
      <div className="filters">
        <div className="field"><label htmlFor="from">From</label><input id="from" type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setStatus(""); }} /></div>
        <div className="field"><label htmlFor="until">To</label><input id="until" type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setStatus(""); }} /></div>
      </div>
      {invalid && <p className="error" role="alert">Choose a start date on or before the end date.</p>}
      <section className="flow" aria-label="Report totals">
        <dl>
          <div><dt>Income</dt><dd>{show(totals.income)}</dd></div>
          <div><dt>Spent</dt><dd>{show(totals.expense)}</dd></div>
          <div><dt>Kept</dt><dd>{formatMoney(money(totals.net, base))}</dd></div>
        </dl>
        {totals.excluded > 0 && <p className="warning small">{totals.excluded} entry(ies) without a rate are not in these totals. The export still lists them.</p>}
      </section>
      <div className="actions">
        <button className="btn" disabled={!rows.length} onClick={download}>Download CSV</button>
        <button className="btn secondary" disabled={!rows.length} onClick={copy}>Copy CSV</button>
      </div>
      <p className="muted small" role="status">{status || `${rows.length} transaction(s) in this range.`}</p>
      {rows.length > 0 && (
        <ul className="rows card">
          {rows.slice(0, 50).map((t) => <TransactionRow key={t.id} t={t} />)}
        </ul>
      )}
      {rows.length > 50 && <p className="muted small">Showing the newest 50. The export includes all {rows.length}.</p>}
    </>
  );
}
