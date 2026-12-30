import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { ArrowLeftRight, BarChart3, Bell, FileText, House, Landmark, Menu, Percent, PieChart, Plus, Receipt, Repeat, Settings, Sparkles, Tags, CalendarDays, Target, Upload, X } from "lucide-react";
import { useLedger } from "../data/store";
import type { Transaction } from "../domain/ledger";
import { Brand, ThemeToggle } from "../design/ui";
import { useOnline } from "../pwa";
import { useAlerts } from "../features/Notifications";
import { SOURCE } from "../data/source";
import { TransactionForm } from "../features/AddTransaction";

const groups = [
  { title: "Money", items: [["", "Dashboard", House], ["/transactions", "Transactions", ArrowLeftRight], ["/expenses", "Expenses", Receipt], ["/accounts", "Accounts", Landmark]] },
  { title: "Plan", items: [["/recurring", "Recurring", Repeat], ["/budgets", "Budgets", PieChart], ["/goals", "Savings goals", Target]] },
  { title: "Review", items: [["/weekly", "Weekly summary", CalendarDays], ["/fees", "Transfer costs", Percent], ["/advice", "Advice", Sparkles], ["/analytics", "Analytics", BarChart3], ["/reports", "Reports", FileText]] },
  { title: "Manage", items: [["/import", "Import CSV", Upload], ["/categories", "Categories", Tags], ["/settings", "Settings", Settings]] },
] as const;

const link = ({ isActive }: { isActive: boolean }) => `navlink${isActive ? " active" : ""}`;

function NavGroups({ titles, onNavigate }: { titles: string[]; onNavigate?: () => void }) {
  const { root } = useLedger();
  return groups.filter((g) => titles.includes(g.title)).map((g) => (
    <div className="nav-group" key={g.title}>
      <p>{g.title}</p>
      {g.items.map(([to, label, Icon]) => (
        <NavLink key={to} to={root + to} end={to === ""} className={link} title={label} onClick={onNavigate}>
          <Icon aria-hidden size={20} /><span className="label">{label}</span>
        </NavLink>
      ))}
    </div>
  ));
}

export function AppShell() {
  const [form, setForm] = useState<{ editing?: Transaction } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const more = useRef<HTMLDialogElement>(null);
  const { root, saveTransaction, removeTransaction, latestRates, transactions } = useLedger();
  const alerts = useAlerts().length;
  const offline = !useOnline() && root === "/app";
  const usesProvider = latestRates.some((r) => r.source === SOURCE) || transactions.some((t) => t.type !== "transfer" && t.rate?.source === SOURCE);
  const add = () => setForm({});
  const failed = () => setNotice({ text: "That change wasn't saved. Please try again." });

  const save = (t: Transaction) => {
    if (root === "/app" && !navigator.onLine) return setNotice({ text: "You're offline, so nothing was saved." });
    const isNew = !form?.editing;
    setForm(null);
    setNotice({ text: isNew ? "Transaction added" : "Changes saved", undo: isNew ? () => removeTransaction(t.id).catch(failed) : undefined });
    saveTransaction(t).catch(failed);
  };
  const destroy = (t: Transaction) => {
    if (root === "/app" && !navigator.onLine) return setNotice({ text: "You're offline, so nothing was deleted." });
    setForm(null);
    // Restoring creates the record again, so it starts at version 1.
    setNotice({ text: "Transaction deleted", undo: () => saveTransaction({ ...t, version: 1 }).catch(failed) });
    removeTransaction(t.id).catch(failed);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input, select, textarea, dialog");
      if (e.key.toLowerCase() === "n" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setForm({});
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <nav className="sidebar" aria-label="Main">
        <Brand to={root} />
        <NavGroups titles={["Money", "Plan", "Review", "Manage"]} />
      </nav>
      <div>
        <header className="topbar">
          <Brand to={root} />
          <ThemeToggle />
          <NavLink to={`${root}/notifications`} className="btn icon bell" aria-label={alerts ? `Notifications, ${alerts}` : "Notifications"}><Bell aria-hidden size={20} />{alerts > 0 && <i aria-hidden />}</NavLink>
          <button className="btn add-desktop" onClick={add} aria-keyshortcuts="n">
            <Plus aria-hidden size={18} />Add transaction
          </button>
        </header>
        {root === "/demo" && <p className="banner">Preview with sample data. Nothing is saved, and changes reset when you reload.</p>}
        {offline && <p className="banner" role="status">You're offline. You can look at what's loaded, but changes can't be saved.</p>}
        <main id="main" tabIndex={-1} className="page"><Outlet context={(t: Transaction) => setForm({ editing: t })} />
          {usesProvider && <p className="attribution"><a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></p>}
        </main>
      </div>

      <nav className="bottomnav" aria-label="Main">
        <NavLink to={root} end><House aria-hidden size={20} />Home</NavLink>
        <NavLink to={`${root}/transactions`}><ArrowLeftRight aria-hidden size={20} />Transactions</NavLink>
        <button className="add" onClick={add}><span><Plus aria-hidden size={22} /></span>Add</button>
        <NavLink to={`${root}/expenses`}><Receipt aria-hidden size={20} />Expenses</NavLink>
        <button onClick={() => more.current?.showModal()}><Menu aria-hidden size={20} />More</button>
      </nav>

      <dialog ref={more} aria-label="More pages">
        <div className="split"><h2>More</h2><button className="btn icon" aria-label="Close" onClick={() => more.current?.close()}><X aria-hidden /></button></div>
        <NavLink to={`${root}/accounts`} className={link} onClick={() => more.current?.close()}><Landmark aria-hidden size={20} />Accounts</NavLink>
        <NavLink to={`${root}/recurring`} className={link} onClick={() => more.current?.close()}><Repeat aria-hidden size={20} />Recurring</NavLink>
        <NavLink to={`${root}/goals`} className={link} onClick={() => more.current?.close()}><Target aria-hidden size={20} />Savings goals</NavLink>
        <NavLink to={`${root}/budgets`} className={link} onClick={() => more.current?.close()}><PieChart aria-hidden size={20} />Budgets</NavLink>
        <NavGroups titles={["Review", "Manage"]} onNavigate={() => more.current?.close()} />
      </dialog>

      {form && <TransactionForm editing={form.editing} onClose={() => setForm(null)} onSave={save} onDelete={destroy} />}
      {notice && <Toast key={notice.text} notice={notice} onDone={() => setNotice(null)} />}
    </div>
  );
}

type Notice = { text: string; undo?: () => void };

function Toast({ notice, onDone }: { notice: Notice; onDone: () => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onDone, 8000);
    return () => clearTimeout(timer);
  }, [paused, onDone]);
  return (
    <div className="toast" role="status" onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
      {notice.text}
      {notice.undo && <button className="btn quiet" onClick={() => { notice.undo!(); onDone(); }}>Undo</button>}
    </div>
  );
}
