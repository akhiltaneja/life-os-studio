"use client";

import { useState } from "react";
import { TransactionTimeline } from "@/components/finance/TransactionTimeline";
import { groupByMonth, monthlyGroup, type MonthlyGroup } from "@/lib/transaction-monthly-groups";
import type { Account, Transaction } from "@/lib/types";

const cards: { key: MonthlyGroup; label: string }[] = [
  { key: "quick", label: "Quick Commerce Grocery" },
  { key: "upi", label: "UPI" },
  { key: "dust", label: "Dust Transactions" },
  { key: "refund", label: "Refunds" },
];

const amount = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);

export function MonthlyTransactionView({ transactions, accounts, rate, onEdit, sortOrder }: {
  transactions: Transaction[]; accounts: Account[]; rate: number;
  onEdit: (transaction: Transaction) => void; sortOrder: "newest" | "oldest";
}) {
  const [showGrouped, setShowGrouped] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  return <div className="space-y-8">
    <label className="flex cursor-pointer items-center gap-2 px-1 text-sm text-fg">
      <input type="checkbox" checked={showGrouped} onChange={(event) => setShowGrouped(event.target.checked)} className="size-4 accent-current" />
      Show grouped transactions in the list
    </label>
    {groupByMonth(transactions, sortOrder).map(([month, entries]) => {
      const label = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
      const visible = showGrouped ? entries : entries.filter((entry) => !monthlyGroup(entry));
      return <section key={month} aria-label={label} className="space-y-4">
        <h2 className="text-xl font-semibold text-fg">{label}</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const items = entries.filter((entry) => monthlyGroup(entry) === card.key);
            const groupId = `${month}-${card.key}`;
            return <div key={card.key} className="group relative rounded-xl border border-border bg-card" onKeyDown={(event) => { if (event.key === "Escape") setOpenGroup(null); }}>
              <button type="button" aria-expanded={openGroup === groupId} aria-label={`${card.label} details for ${label}`} onClick={() => setOpenGroup(openGroup === groupId ? null : groupId)} className="w-full cursor-pointer p-4 text-left focus-visible:outline-2 focus-visible:outline-fg">
                <p className="text-sm text-fg-muted">{card.label}</p>
                <p className="mt-2 text-xl font-semibold tabular-nums text-fg">{amount(items.reduce((sum, item) => sum + Number(item.amount), 0))}</p>
                <p className="mt-1 text-xs text-fg-muted">{items.length} {items.length === 1 ? "entry" : "entries"} · View details</p>
              </button>
              <div className={`absolute left-0 top-full z-20 max-h-80 w-80 max-w-[85vw] overflow-auto rounded-xl border border-border bg-card p-3 shadow-lg group-hover:block group-focus-within:block ${openGroup === groupId ? "block" : "hidden"}`}>
                <p className="mb-2 text-sm font-semibold text-fg">{card.label} · {label}</p>
                {items.length ? <ul className="space-y-3">{items.map((item) => <li key={item.id} className="border-b border-border pb-2 text-sm last:border-0">
                  <div className="flex justify-between gap-3"><span className="font-medium text-fg">{item.title}</span><span className="whitespace-nowrap tabular-nums">{amount(Number(item.amount))}</span></div>
                  <p className="text-xs text-fg-muted">{item.date} · {accounts.find((account) => account.id === item.account_id)?.name ?? "Account unknown"} · {item.category}</p>
                  {item.notes ? <p className="mt-1 whitespace-pre-wrap text-xs text-fg-muted">{item.notes}</p> : null}
                </li>)}</ul> : <p className="text-xs text-fg-muted">No entries in this group.</p>}
              </div>
            </div>;
          })}
        </div>
        {visible.length ? <TransactionTimeline transactions={visible} accounts={accounts} rate={rate} onEdit={onEdit} sortOrder={sortOrder} /> :
          <p className="px-1 text-sm text-fg-muted">All matching transactions are grouped above. Turn on the toggle to see them.</p>}
      </section>;
    })}
  </div>;
}
