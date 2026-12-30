/** Two kinds of help: tips worked out here, and an AI answer the person asks for. */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { PiggyBank, Sparkles, TrendingUp, TriangleAlert } from "lucide-react";
import { useLedger } from "../data/store";
import { periodTotals } from "../domain/ledger";
import { budgetRows, monthDays, periodRange } from "../domain/planning";
import { formatMoney, money } from "../domain/money";

const url = (import.meta.env.VITE_RATES_URL as string | undefined)?.replace(/\/$/, "");

export function Advice() {
  const { transactions, accounts, categories, budgets, base, today, root } = useLedger();
  const asked = (useLocation().state as { question?: string } | null)?.question;
  const [question, setQuestion] = useState(asked?.slice(0, 300) ?? "Where could I spend less next month?");
  // Arriving from an insight: take the person to the question, not the top of the page.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (asked) form.current?.scrollIntoView({ block: "start" }); }, [asked]);
  const [agreed, setAgreed] = useState(false);
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const range = periodRange("month", today);
  const now = periodTotals(transactions, accounts, base, range.from, range.to);
  const before = periodTotals(transactions, accounts, base, range.prevFrom, range.prevTo);
  const show = (minor: number) => formatMoney(money(minor, base));
  const nameOf = (id: string) => (id === "total" ? "All spending" : categories.find((c) => c.id === id)?.name ?? "Uncategorised");
  const top = [...now.byCategory].sort((a, b) => b[1] - a[1]);
  const { rows } = budgetRows(budgets, now.byCategory, now.expense, base);
  const passed = +today.slice(8) / monthDays(today.slice(0, 7));

  const tips: { icon: typeof PiggyBank; title: string; text: string; to: string; action: string }[] = [];
  const tight = rows.find((b) => b.spent > b.limitMinor) ?? rows.find((b) => b.spent > b.limitMinor * passed && b.spent >= b.limitMinor * 0.5);
  if (tight) {
    const over = tight.spent - tight.limitMinor;
    tips.push({
      icon: TriangleAlert, title: `Watch ${nameOf(tight.category)}`, to: "budgets", action: "Open budgets",
      text: over > 0 ? `It is ${show(over)} over its limit this month.` : `${show(tight.limitMinor - tight.spent)} is left, and it is running ahead of the calendar.`,
    });
  }
  const rise = top.map(([id, value]) => ({ id, up: value - (before.byCategory.get(id) ?? 0) })).sort((a, b) => b.up - a.up)[0];
  if (rise && rise.up > 0 && before.expense > 0) {
    tips.push({ icon: TrendingUp, title: `${nameOf(rise.id)} is up`, text: `${show(rise.up)} more than at this point last month.`, to: "expenses", action: "See expenses" });
  }
  if (now.net > 0) tips.push({ icon: PiggyBank, title: "Put some aside", text: `Income is ${show(now.net)} ahead of spending so far. A savings goal can hold part of it.`, to: "goals", action: "Open goals" });
  if (!rows.length && top.length) tips.push({ icon: PiggyBank, title: "Set a first budget", text: `${nameOf(top[0][0])} is your biggest cost at ${show(top[0][1])}.`, to: "budgets", action: "Add a budget" });

  const ready = root === "/app" && !!url;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return setStatus("Type a question first.");
    if (!agreed) return setStatus("Tick the box to allow sending the summary.");
    if (!navigator.onLine) return setStatus("You're offline. Try again when you reconnect.");
    setBusy(true);
    setAnswer("");
    setStatus("Thinking…");
    try {
      const { services } = await import("../data/firebase");
      const token = await services!.auth.currentUser!.getIdToken();
      const response = await fetch(`${url}/advice`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          question: question.trim(), period: `${range.from} to ${range.to}`, income: show(now.income), spent: show(now.expense),
          categories: top.slice(0, 8).map(([id, value]) => ({ name: nameOf(id), amount: show(value), share: `${Math.round((value * 100) / now.expense)}%` })),
          budgets: rows.slice(0, 8).map((b) => ({ name: nameOf(b.category), spent: show(b.spent), limit: show(b.limitMinor) })),
        }),
      });
      if (response.status === 429) setStatus("That's the limit for this hour. Try again later.");
      else if (!response.ok) setStatus("The AI isn't available right now. Your tips above still work.");
      else {
        setAnswer((await response.json()).advice);
        setStatus("");
      }
    } catch {
      setStatus("The AI isn't available right now. Your tips above still work.");
    }
    setBusy(false);
  };

  return (
    <>
      <h1>Advice</h1>
      <h2>Tips from this month</h2>
      {tips.length === 0 ? <div className="card"><p>Record some income or spending and tips will appear here.</p></div> : (
        <ul className="tips">
          {tips.map((t) => (
            <li className="card" key={t.title}>
              <span className="orb"><t.icon aria-hidden size={22} /></span>
              <h3>{t.title}</h3>
              <p className="muted">{t.text}</p>
              <Link className="btn secondary" to={`${root}/${t.to}`}>{t.action}</Link>
            </li>
          ))}
        </ul>
      )}
      <form ref={form} className="card ai" onSubmit={submit} noValidate>
        <div className="split"><h2>Ask the AI</h2><Sparkles aria-hidden /></div>
        {!ready && (
          <p className="muted">
            {root === "/demo" ? "AI answers need your own account. Nothing from this sample is sent anywhere." : "The AI service isn't set up yet."}
          </p>
        )}
        <div className="field">
          <label htmlFor="question">Your question</label>
          <textarea id="question" className="input" maxLength={300} value={question} disabled={!ready} onChange={(e) => setQuestion(e.target.value)} />
        </div>
        <label className="check">
          <input type="checkbox" checked={agreed} disabled={!ready} onChange={(e) => setAgreed(e.target.checked)} />
          Send this month's totals, categories and budgets to the AI. No notes or account names.
        </label>
        <button className="btn" disabled={!ready || busy}>{busy ? "Please wait…" : "Ask"}</button>
        <p role="status">{status}</p>
        {answer && <p className="answer">{answer}</p>}
        <p className="muted small">AI can be wrong. This is general budgeting help, not financial advice.</p>
      </form>
    </>
  );
}
