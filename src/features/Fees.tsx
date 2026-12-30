import { useOutletContext } from "react-router-dom";
import { useLedger } from "../data/store";
import { feeReport } from "../domain/fees";
import type { Transaction } from "../domain/ledger";
import { formatMoney, money } from "../domain/money";
import { shortDate } from "../design/ui";

export const percentOf = (tenths: number) => `${(Math.abs(tenths) / 10).toFixed(1)}%`;

export function Fees() {
  const { transactions, accounts, base, latestRates } = useLedger();
  const edit = useOutletContext<(t: Transaction) => void>();
  const { rows, missing, routes, total, unvalued } = feeReport(transactions, accounts, base, latestRates);
  return (
    <>
      <h1>Transfer costs</h1>
      <p className="muted">What you lose moving money between currencies: the amount that arrived, compared with the market rate. It's an estimate, because rates move during the day.</p>
      {!rows.length && !missing.length && <div className="card"><p>No currency transfers yet. Add a transfer between accounts in different currencies.</p></div>}
      {rows.length > 0 && (
        <>
          <section className="balance fee-total" aria-labelledby="fee-total">
            <h2 id="fee-total">{total >= 0 ? "Estimated cost so far" : "Better than market so far"}</h2>
            <p className="figure">{formatMoney(money(Math.abs(total), base))}</p>
            <p className="small muted">Across {rows.length - unvalued} transfer(s){unvalued ? `; ${unvalued} can't be valued in ${base} yet` : ""}.</p>
          </section>
          <section className="card">
            <h2>By route, cheapest first</h2>
            <ul className="rows">
              {routes.map((r) => (
                <li className="row" key={r.key}>
                  <span className="grow"><strong>{r.from.name} to {r.to.name}</strong><span className="meta">{r.count} transfer(s)</span></span>
                  <strong>{percentOf(r.tenths)} {r.tenths < 0 ? "better" : "cost"}</strong>
                </li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>Each transfer</h2>
            <ul className="rows">
              {rows.map((r) => (
                <li className="row" key={r.t.id}>
                  <span className="grow">
                    <strong>{formatMoney(money(r.t.amountMinor, r.from.currency))} → {formatMoney(money(r.t.toAmountMinor, r.to.currency))}</strong>
                    <span className="meta">{shortDate(r.t.date)} {r.t.date.slice(0, 4)}. {r.cost < 0 ? "Better" : "Cost"}: {formatMoney(money(Math.abs(r.cost), r.to.currency))} ({percentOf(r.tenths)})</span>
                  </span>
                  <button className="btn quiet" aria-label={`Edit transfer of ${shortDate(r.t.date)}`} onClick={() => edit(r.t)}>Edit</button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {missing.length > 0 && (
        <section className="card">
          <h2>Need a market rate</h2>
          <p className="muted small">Add the rate for that day to see what these cost.</p>
          <ul className="rows">
            {missing.map(({ t, from, to }) => (
              <li className="row" key={t.id}>
                <span className="grow"><strong>{from.name} to {to.name}</strong><span className="meta">{shortDate(t.date)} {t.date.slice(0, 4)}, {formatMoney(money(t.amountMinor, from.currency))}</span></span>
                <button className="btn quiet" aria-label={`Add rate for ${shortDate(t.date)}`} onClick={() => edit(t)}>Add rate</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
