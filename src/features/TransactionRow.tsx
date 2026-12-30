import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil } from "lucide-react";
import { useLedger } from "../data/store";
import { convert, type Transaction } from "../domain/ledger";
import { formatMoney, money } from "../domain/money";
import { Amount, shortDate } from "../design/ui";

export function TransactionRow({ t, onEdit }: { t: Transaction; onEdit?: (t: Transaction) => void }) {
  const { base, accounts, categories } = useLedger();
  const nameOf = (id: string) => accounts.find((a) => a.id === id);
  const account = nameOf(t.accountId);
  if (!account) return null;
  const edit = onEdit && (
    <button className="btn icon" aria-label={`Edit ${t.note || t.type}, ${shortDate(t.date)}`} onClick={() => onEdit(t)}>
      <Pencil aria-hidden size={16} />
    </button>
  );
  const value = money(t.type === "income" ? t.amountMinor : -t.amountMinor, account.currency);
  if (t.type === "transfer") {
    const to = nameOf(t.toAccountId);
    if (!to) return null;
    return (
      <li className="row">
        <span className="tile"><ArrowLeftRight aria-hidden size={18} /></span>
        <span className="grow">
          <strong>{t.note || "Transfer"}</strong>
          <span className="meta">{account.name} → {to.name}, {shortDate(t.date)}</span>
        </span>
        <span className="amount">
          <strong>{formatMoney(money(t.amountMinor, account.currency))}</strong>
          <span className="meta">
            {account.currency === to.currency ? "Transfer" : `received ${formatMoney(money(t.toAmountMinor, to.currency))}`}
          </span>
        </span>
        {edit}
      </li>
    );
  }
  const category = categories.find((c) => c.id === t.category)?.name ?? "Uncategorised";
  const Icon = t.type === "income" ? ArrowDownLeft : ArrowUpRight;
  return (
    <li className="row">
      <span className={`tile ${t.type}`}><Icon aria-hidden size={18} /></span>
      <span className="grow">
        <strong>{t.note || category}</strong>
        <span className="meta">{category}, {account.name}, {shortDate(t.date)}</span>
      </span>
      <span className="sr-only">{t.type === "income" ? "Income" : "Expense"}</span>
      <Amount value={value} converted={convert(value, base, t.rate)} rate={t.rate} sign tone={t.type === "income" ? "positive" : undefined} />
      {edit}
    </li>
  );
}
