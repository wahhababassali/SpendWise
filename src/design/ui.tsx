import { Logo } from "./Logo";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import { formatMoney, type Money } from "../domain/money";
import type { Rate } from "../domain/ledger";

export const Brand = ({ to = "/" }: { to?: string }) => (
  <Link to={to} className="brand" aria-label="SpendWise">
    <Logo />
    <span className="label">SpendWise</span>
  </Link>
);

const stored = () => {
  try { return localStorage.getItem("theme"); } catch { return null; }
};

export function ThemeToggle() {
  const [theme, setTheme] = useState(
    () => stored() ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      className="btn icon"
      aria-label={`Use ${next} theme`}
      onClick={() => {
        setTheme(next);
        try { localStorage.setItem("theme", next); } catch { /* storage unavailable */ }
      }}
    >
      {theme === "dark" ? <Sun aria-hidden size={20} /> : <Moon aria-hidden size={20} />}
    </button>
  );
}

export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Original amount first; the converted value and its rate date second. */
export function Amount({ value, converted, rate, sign, tone }: {
  value: Money; converted?: Money | null; rate?: Rate; sign?: boolean; tone?: string;
}) {
  const foreign = converted === null || (converted && converted.currency !== value.currency);
  return (
    <span className="amount">
      <strong className={tone}>{formatMoney(value, { sign })}</strong>
      {foreign && (
        <span className="meta">
          {converted ? `≈ ${formatMoney(converted)}${rate ? `, ${shortDate(rate.date)} rate` : ""}` : "Rate pending"}
        </span>
      )}
    </span>
  );
}

export function BudgetProgress({ name, spent, limit, currency, pace }: { name: string; spent: number; limit: number; currency: string; pace?: number }) {
  const percent = Math.floor((spent * 100) / limit);
  const state = spent > limit ? "over" : percent >= 80 ? "near" : "";
  const left = formatMoney({ minor: Math.abs(limit - spent), currency });
  return (
    <li className="row">
      <div className="grow">
        <div className="split">
          <strong>{name}</strong>
          <span className={state === "over" ? "negative" : state === "near" ? "warning" : "muted"}>
            {spent > limit ? `${left} over` : `${left} left`}
          </span>
        </div>
        <div className="pace" aria-hidden>
          <div className="bar"><i className={state} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
          {pace !== undefined && <b style={{ left: `${pace * 100}%` }} />}
        </div>
        <span className="meta">
          {formatMoney({ minor: spent, currency })} of {formatMoney({ minor: limit, currency })} ({percent}%)
        </span>
      </div>
    </li>
  );
}
