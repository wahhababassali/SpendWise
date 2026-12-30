import { useState } from "react";
import { LogOut } from "lucide-react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { useLedger, type Category } from "../data/store";
import { InstallApp } from "../design/InstallApp";
import { netWorth, type Account, type Transaction } from "../domain/ledger";
import { Amount } from "../design/ui";
import { Modal } from "../design/Modal";
import { CurrencySelect } from "../design/currency";
import { AccountForm } from "./AccountForm";
import { newestFirst } from "./Dashboard";
import { TransactionRow } from "./TransactionRow";

const useEdit = () => useOutletContext<(t: Transaction) => void>();

export function Transactions() {
  const { root, transactions, categories } = useLedger();
  const edit = useEdit();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const label = (t: Transaction) => (t.type === "transfer" ? "transfer" : categories.find((c) => c.id === t.category)?.name ?? "");
  const found = newestFirst(transactions).filter(
    (t) => (type === "all" || t.type === type) && `${t.note} ${label(t)}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="split"><h1>Transactions</h1><Link className="btn secondary" to={`${root}/import`}>Import CSV</Link></div>
      <div className="filters">
        <input className="input" type="search" aria-label="Search by note or category" placeholder="Search note or category" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input" aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option><option value="transfer">Transfers</option>
        </select>
      </div>
      <p className="muted small" role="status">{found.length} of {transactions.length} transactions</p>
      {found.length ? (
        [...new Set(found.map((t) => t.date))].map((date) => (
          <section key={date}>
            <h2 className="day">{new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</h2>
            <ul className="rows">{found.filter((t) => t.date === date).map((t) => <TransactionRow key={t.id} t={t} onEdit={edit} />)}</ul>
          </section>
        ))
      ) : (
        <div className="card">
          <p>{transactions.length ? "No transactions match." : "No transactions yet. Use Add to record your first."}</p>
          {transactions.length > 0 && <button className="btn secondary" onClick={() => { setQuery(""); setType("all"); }}>Clear filters</button>}
        </div>
      )}
    </>
  );
}

export function Accounts() {
  const { transactions, accounts, latestRates, base, saveAccount } = useLedger();
  const [form, setForm] = useState<{ editing?: Account } | null>(null);
  const [error, setError] = useState("");
  const worth = netWorth(accounts, transactions, base, latestRates);
  const save = (account: Account) => {
    setForm(null);
    setError("");
    saveAccount(account).catch(() => setError("The account wasn't saved. Please try again."));
  };
  return (
    <>
      <div className="split"><h1>Accounts</h1><button className="btn" onClick={() => setForm({})}>Add account</button></div>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="rows card">
        {worth.rows.map((r) => (
          <li className="row" key={r.account.id}>
            <span className="grow">
              <strong>{r.account.name}</strong>
              <span className="meta">{r.account.kind}, {r.account.currency}{r.account.archived ? ", archived" : ""}</span>
            </span>
            <Amount value={r.balance} converted={r.converted} rate={r.rate} />
            <button className="btn quiet" aria-label={`Edit ${r.account.name}`} onClick={() => setForm({ editing: r.account })}>Edit</button>
          </li>
        ))}
      </ul>
      {form && (
        <Modal title={form.editing ? "Edit account" : "Add account"} onClose={() => setForm(null)}>
          <AccountForm initial={form.editing} defaultCurrency={base} action="Save account" onSubmit={(a) => save({ ...a, id: form.editing?.id ?? crypto.randomUUID() })} />
          {form.editing && (() => {
            const balance = worth.rows.find((r) => r.account.id === form.editing!.id)!.balance.minor;
            const archived = !!form.editing.archived;
            return (
              <>
                <button className="btn secondary" disabled={!archived && balance !== 0} onClick={() => save({ ...form.editing!, archived: !archived })}>
                  {archived ? "Restore account" : "Archive account"}
                </button>
                {!archived && balance !== 0 && <p className="muted small">Bring the balance to zero before archiving.</p>}
              </>
            );
          })()}
        </Modal>
      )}
    </>
  );
}

export function Categories() {
  const { categories, saveCategory } = useLedger();
  const [form, setForm] = useState<{ editing?: Category } | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<Category["type"]>("expense");
  const [error, setError] = useState("");
  const open = (editing?: Category) => {
    setForm({ editing });
    setName(editing?.name ?? "");
    setError("");
  };
  const save = (c: Category) => {
    setForm(null);
    saveCategory(c).catch(() => setError("The category wasn't saved. Please try again."));
  };
  return (
    <>
      <div className="split"><h1>Categories</h1><button className="btn" onClick={() => open()}>Add category</button></div>
      <fieldset className="segmented">
        <legend className="sr-only">Category type</legend>
        {(["expense", "income"] as const).map((t) => (
          <label key={t}><input type="radio" name="category-type" checked={type === t} onChange={() => setType(t)} />{t === "expense" ? "Expense" : "Income"}</label>
        ))}
      </fieldset>
      {error && !form && <p className="error" role="alert">{error}</p>}
      <ul className="rows card">
        {categories.filter((c) => c.type === type).map((c) => (
          <li className="row" key={c.id}>
            <span className="grow"><strong>{c.name}</strong>{c.archived && <span className="meta">Archived</span>}</span>
            <button className="btn quiet" aria-label={`Edit ${c.name}`} onClick={() => open(c)}>Edit</button>
          </li>
        ))}
      </ul>
      {form && (
        <Modal title={form.editing ? "Edit category" : `Add ${type} category`} onClose={() => setForm(null)}>
          <form noValidate onSubmit={(e) => {
            e.preventDefault();
            const clean = name.trim();
            const id = form.editing?.id ?? crypto.randomUUID();
            const kind = form.editing?.type ?? type;
            if (!clean) return setError("Enter a name.");
            if (categories.some((c) => c.id !== id && c.type === kind && c.name.toLowerCase() === clean.toLowerCase())) return setError("That name is already used.");
            save({ id, name: clean, type: kind, archived: form.editing?.archived });
          }}>
            <div className="field">
              <label htmlFor="cat-name">Name</label>
              <input id="cat-name" className="input" maxLength={40} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
              {error && <span className="error" role="alert">{error}</span>}
            </div>
            <button className="btn">Save category</button>
            {form.editing && (
              <button type="button" className="btn secondary" onClick={() => save({ ...form.editing!, archived: !form.editing!.archived })}>
                {form.editing.archived ? "Restore category" : "Archive category"}
              </button>
            )}
          </form>
        </Modal>
      )}
    </>
  );
}

export function Settings() {
  const { base, root, setBase } = useLedger();
  const [message, setMessage] = useState("");
  const [leaving, setLeaving] = useState(false);
  const navigate = useNavigate();
  function signOut() {
    if (root !== "/app") return navigate("/signed-out?sample");
    // A full load drops everything held in memory.
    import("../data/auth").then((m) => m.logOut())
      .then(() => location.assign("/signed-out"))
      .catch(() => { setLeaving(false); setMessage("You're still signed in. Please try again."); });
  }
  return (
    <>
      <h1>Settings</h1>
      <section className="card">
        <div className="field">
          <label htmlFor="base-setting">Base currency</label>
          <CurrencySelect id="base-setting" value={base} disabled={root === "/demo"} onChange={(code) => {
            if (!code) return;
            setMessage("Base currency updated.");
            setBase(code).catch(() => setMessage("That change wasn't saved."));
          }} />
          <span className="muted small">{root === "/demo" ? "The sample ledger stays in GHS." : "Accounts and transactions keep their own currencies."}</span>
        </div>
        <p role="status">{message}</p>
        <InstallApp />
        <button className="btn secondary" onClick={() => setLeaving(true)}><LogOut aria-hidden size={18} />Sign out</button>
      </section>
      <section className="card danger-zone">
        <h2>Delete account</h2>
        <p className="muted small">Erases your records and login for good.</p>
        <Link className="btn secondary danger" to="/delete-account">Delete account</Link>
      </section>
      {leaving && (
        <Modal title="Sign out?" onClose={() => setLeaving(false)}>
          <p className="muted">{root === "/app" ? "You'll need to sign in again to see your records." : "This is the sample ledger, so this only shows the sign-out screen."}</p>
          <div className="stack">
            <button className="btn wide" onClick={signOut}>Sign out</button>
            <button className="btn secondary wide" onClick={() => setLeaving(false)}>Stay signed in</button>
          </div>
        </Modal>
      )}
    </>
  );
}
