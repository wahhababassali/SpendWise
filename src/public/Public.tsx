import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Amount, Brand, BudgetProgress, ThemeToggle } from "../design/ui";
import { Footer } from "./Footer";
import art from "../assets/hero-art.webp";
import homeShot from "../assets/shot-home.webp";
import expensesShot from "../assets/shot-expenses.webp";
import spheres from "../assets/art-spheres.webp";
import bars from "../assets/art-bars.webp";
import goal from "../assets/art-goal.webp";
import shield from "../assets/art-shield.webp";
import analyticsShot from "../assets/shot-analytics.webp";
import { netWorth, type Account, type Rate, type Transaction } from "../domain/ledger";
import { formatMoney } from "../domain/money";

export function Frame({ children, heat }: { children: ReactNode; heat?: boolean }) {
  return (
    <>
      <div className={heat ? "on-heat hero-top" : undefined}>
        <header className="wrap public-head">
          <Brand />
          <nav className="split" aria-label="Account">
            <ThemeToggle />
            <Link className="btn quiet" to="/signin">Sign in</Link>
            <Link className="btn hide-phone" to="/signup">Create free account</Link>
          </nav>
        </header>
      </div>
      <main>{children}</main>
      <Footer />
    </>
  );
}

const demoAccounts: Account[] = [
  { id: "w", name: "Main wallet", kind: "Cash", currency: "GHS", openingMinor: 344000 },
  { id: "d", name: "Dollar account", kind: "Bank", currency: "USD", openingMinor: 20000 },
];
const demoRate: Rate = { from: "USD", to: "GHS", value: "12.80", date: "2026-12-28", source: "Illustrative rate" };
const moves = {
  move: {
    label: "Move USD 50 to wallet",
    result: "You moved money, you didn't spend it. The total stays the same.",
    tx: { id: "m", type: "transfer", date: "2026-12-28", note: "", accountId: "d", amountMinor: 5000, toAccountId: "w", toAmountMinor: 64000 },
  },
  spend: {
    label: "Spend USD 20",
    result: "USD 20.00 spent, recorded in dollars. The total drops by GHS 256.00.",
    tx: { id: "s", type: "expense", date: "2026-12-28", note: "", accountId: "d", amountMinor: 2000, category: "x", rate: demoRate },
  },
} satisfies Record<string, { label: string; result: string; tx: Transaction }>;

/** A live ledger on the same money rules the app uses. */
function TryLedger() {
  const [done, setDone] = useState<(keyof typeof moves)[]>([]);
  const worth = netWorth(demoAccounts, done.map((key) => moves[key].tx), "GHS", [demoRate]);
  return (
    <div className="try">
      <p className="muted small">Try it. Sample ledger, illustrative rate 1 USD = GHS 12.80.</p>
      <p className="figure">{formatMoney(worth.total)}</p>
      <ul className="rows">
        {worth.rows.map((r) => (
          <li className="row" key={r.account.id}>
            <span className="grow"><strong>{r.account.name}</strong></span>
            <Amount value={r.balance} converted={r.converted} />
          </li>
        ))}
      </ul>
      <div className="actions">
        {(Object.keys(moves) as (keyof typeof moves)[]).map((key) => (
          <button key={key} className="btn secondary" disabled={done.includes(key)} onClick={() => setDone([...done, key])}>{moves[key].label}</button>
        ))}
        {done.length > 0 && <button className="btn quiet" onClick={() => setDone([])}>Reset</button>}
      </div>
      <p role="status" className="small">{done.length ? moves[done[done.length - 1]].result : "Choose an action and watch the total."}</p>
    </div>
  );
}

export function Landing() {
  return (
    <Frame heat>
      <div className="on-heat hero-slab">
        <section className="wrap hero">
          <div>
            <h1>Every currency, one honest total.</h1>
            <p className="lead">Track income, spending and savings across your accounts. SpendWise keeps each original amount and shows the rate behind every conversion. Free to use.</p>
            <Link className="btn" to="/signup">Create free account</Link>
          </div>
          <img className="hero-art" src={art} width={900} height={829} alt="A SpendWise card surrounded by coins in several currencies" />
        </section>
      </div>
      <div className="fan" role="group" aria-label="App screens with sample data">
        {([[homeShot, "Dashboard"], [expensesShot, "Expenses"], [analyticsShot, "Analytics"]] as const).map(([src, name]) => (
          <div className="phone" key={name}>
            <div className="phone-body"><img src={src} width={390} height={844} alt={`${name} screen of SpendWise on a phone, showing sample data`} /></div>
          </div>
        ))}
      </div>

      <section className="wrap feature">
        <img src={spheres} width={760} height={700} loading="lazy" alt="" />
        <div>
          <h2>See where it all goes.</h2>
          <p>Every category becomes a bubble, sized by what you spent. Your biggest cost stands out in gold.</p>
          <Link className="btn" to="/demo/expenses">Open the expense view</Link>
        </div>
      </section>

      <section className="band on-heat">
        <div className="wrap feature flip">
          <img src={bars} width={760} height={600} loading="lazy" alt="" />
          <div>
            <h2>Months you can compare at a glance.</h2>
            <p>Income and spending stand side by side, converted to your base currency. Moving money between your own accounts is never counted.</p>
          </div>
        </div>
      </section>

      <section className="wrap showcase">
        <div>
          <h2>Moving money isn't spending it.</h2>
          <p>Transfer between your accounts, or spend from one, and watch the total respond.</p>
        </div>
        <TryLedger />
      </section>

      <section className="wrap feature">
        <img src={goal} width={760} height={700} loading="lazy" alt="" />
        <div>
          <h2>Save toward something real.</h2>
          <p>Set a target, earmark money already in your accounts, and see how much to add each month.</p>
          <div className="card">
            <ul className="rows">
              <BudgetProgress name="Shopping" spent={46000} limit={45000} currency="GHS" pace={28 / 31} />
              <BudgetProgress name="Food and dining" spent={76000} limit={100000} currency="GHS" pace={28 / 31} />
            </ul>
          </div>
          <p className="muted small">Budgets show what's left, too.</p>
        </div>
      </section>

      <section className="band tint">
        <div className="wrap feature flip">
          <img src={art} width={900} height={829} loading="lazy" alt="" />
          <div>
            <h2>What you spent stays what you spent.</h2>
            <p>A dollar payment remains a dollar payment. The converted value sits beside it with its rate date, and if no rate exists SpendWise says so instead of guessing.</p>
            <div className="card">
              <ul className="rows">
                <li className="row"><span className="grow"><strong>Freelance payment</strong><span className="meta">Dollar account, 27 Dec</span></span><Amount value={{ minor: 10000, currency: "USD" }} converted={{ minor: 128000, currency: "GHS" }} rate={{ ...demoRate, date: "2026-12-27" }} sign tone="positive" /></li>
                <li className="row"><span className="grow"><strong>Groceries</strong><span className="meta">Main wallet, 28 Dec</span></span><Amount value={{ minor: -18650, currency: "GHS" }} sign /></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="closing">
        <div className="wrap feature">
          <img src={shield} width={760} height={700} loading="lazy" alt="" />
          <div>
            <h2>No bank passwords. Ever.</h2>
            <p style={{ marginBottom: 24 }}>You record transactions yourself. SpendWise never asks for bank logins or card numbers.</p>
            <Link className="btn" to="/signup">Create free account</Link>
          </div>
        </div>
      </section>
    </Frame>
  );
}

export function Draft({ title, children }: { title: string; children: string }) {
  return (
    <Frame>
      <div className="wrap" style={{ paddingBlock: "48px 96px" }}>
        <h1>{title}</h1>
        <p style={{ marginTop: 16 }}>{children}</p>
      </div>
    </Frame>
  );
}
