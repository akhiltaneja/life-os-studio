"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Eye, Pencil } from "lucide-react";
import { CATEGORY_META, type Account, type Currency, type Transaction } from "@/lib/types";
import { groupTransactionsByDate, transactionDayLabel } from "@/lib/transaction-timeline";
import { formatCurrency, formatINR, formatUSD } from "@/lib/utils";

function DayAmounts({ label, amounts }: { label: string; amounts: Partial<Record<Currency, number>> }) {
  const currencies = (["INR", "USD"] as const).filter((currency) => amounts[currency] !== undefined);
  if (!currencies.length) return null;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-fg-muted">{label}</span>
      <span className="font-medium tabular-nums text-fg">
        {currencies.map((currency) => formatCurrency(amounts[currency]!, currency)).join(" + ")}
      </span>
    </span>
  );
}

export function TransactionTimeline({ transactions, accounts, rate, onEdit, onInspect, sortOrder = "newest" }: {
  transactions: Transaction[];
  accounts: Account[];
  rate?: number;
  onEdit?: (transaction: Transaction) => void;
  onInspect?: (transaction: Transaction) => void;
  sortOrder?: "newest" | "oldest";
}) {
  const days = useMemo(() => {
    const grouped = groupTransactionsByDate(transactions);
    return sortOrder === "oldest" ? grouped.reverse() : grouped;
  }, [transactions, sortOrder]);
  const accountById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);

  return (
    <div className="@container space-y-8" aria-label="Transactions grouped by date">
      {days.map((day) => (
        <section key={day.date} aria-labelledby={`day-${day.date}`}>
          <div className="mb-2.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-1">
            <div>
              <h2 id={`day-${day.date}`} className="text-[15.5px] font-bold leading-6 text-fg">
                <time dateTime={day.date}>{transactionDayLabel(day.date)}</time>
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted">
                {transactionDayLabel(day.date, true)} · {day.transactions.length} {day.transactions.length === 1 ? "transaction" : "transactions"}
              </p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Daily totals">
              <DayAmounts label="Spent" amounts={day.expenses} />
              <DayAmounts label="Received" amounts={day.income} />
              {day.transferCount > 0 ? <span className="text-fg-muted">{day.transferCount} {day.transferCount === 1 ? "transfer" : "transfers"}</span> : null}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div aria-hidden="true" className="hidden grid-cols-[128px_minmax(0,1fr)_128px_136px_128px_24px] gap-4 border-b border-border-light bg-bg-secondary/40 px-5 py-3 text-xs font-medium text-fg-muted @min-[880px]:grid">
            <span>Date</span>
            <span>Description</span>
            <span className="text-right">Amount</span>
            <span>Category</span>
            <span>Account</span>
            <span />
          </div>
          <ul className="divide-y divide-border-light">
            {day.transactions.map((transaction) => {
              const isTransfer = transaction.type === "transfer";
              const isIncome = transaction.type === "income";
              const categoryIcon = CATEGORY_META[transaction.category]?.icon;
              const account = accountById.get(transaction.account_id);
              return (
                <li key={`${transaction.type}-${transaction.id}`} className="group grid min-h-[88px] grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-3 py-4 transition-colors hover:bg-bg-secondary/60 sm:px-5 @min-[880px]:grid-cols-[128px_minmax(0,1fr)_128px_136px_128px_24px] @min-[880px]:items-center @min-[880px]:gap-4">
                  <div aria-label="Date" className="col-span-2 text-xs text-fg-muted @min-[880px]:col-span-1">
                    <time dateTime={day.date} className="@min-[880px]:block @min-[880px]:text-sm @min-[880px]:text-fg">{transactionDayLabel(day.date)}</time>
                  </div>
                  <div aria-label="Description" className="min-w-0">
                    <button type="button" onClick={() => (onEdit ?? onInspect)?.(transaction)} aria-label={`${onEdit ? "Edit" : "View"} ${transaction.title}`} className="block max-w-full cursor-pointer rounded text-left text-[17px] font-medium leading-6 text-fg [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg">
                      {transaction.title}
                    </button>
                    {transaction.tags?.length ? <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-fg-muted">
                      {transaction.tags?.map((tag) => (
                        <Link prefetch={false} key={tag} href={`/finance/analysis?tag=${encodeURIComponent(tag)}`} className="max-w-full break-words rounded-full border border-border px-2 py-0.5 text-xs leading-4 hover:border-border hover:text-fg focus-visible:outline-2 focus-visible:outline-fg">{tag}</Link>
                      ))}
                    </div> : null}
                  </div>
                  <div aria-label="Amount" className="flex flex-col items-end gap-0.5 text-right">
                    <p className={`whitespace-nowrap text-[17px] font-semibold leading-[30px] tabular-nums @min-[880px]:text-xl ${isIncome ? "text-green" : "text-fg"}`}>
                      <span className="sr-only">{isTransfer ? "Transfer " : isIncome ? "Income " : "Expense "}</span>
                      {isTransfer ? "" : isIncome ? "+" : "−"}{formatCurrency(transaction.amount, transaction.currency)}
                    </p>
                    {!isTransfer && rate && rate > 0 ? <p className="text-[11px] tabular-nums text-fg-muted" title="Approximate equivalent at the current exchange rate">
                      ≈ {transaction.currency === "INR" ? formatUSD(transaction.amount / rate) : formatINR(transaction.amount * rate)}
                    </p> : isTransfer ? <p className="text-[11px] text-fg-muted">Transfer</p> : null}
                  </div>
                  <div aria-label="Category" className="min-w-0 text-xs @min-[880px]:text-sm">
                    {isTransfer ? <span className="text-fg-muted">Transfer · not spending</span> : <Link prefetch={false} href={`/finance/analysis?category=${encodeURIComponent(transaction.category)}`} className="inline-block max-w-full rounded-md bg-bg-secondary px-2 py-1 font-medium text-fg [overflow-wrap:anywhere] hover:underline focus-visible:outline-2 focus-visible:outline-fg"><span aria-hidden="true">{categoryIcon ?? "↗"} </span>{transaction.category}</Link>}
                  </div>
                  <div aria-label="Account" className="min-w-0 max-w-36 text-right text-xs text-fg-muted [overflow-wrap:anywhere] @min-[880px]:max-w-none @min-[880px]:text-left @min-[880px]:text-sm">
                    {account?.name ?? "Account unavailable"}
                  </div>
                  <button type="button" onClick={() => (onEdit ?? onInspect)?.(transaction)} aria-label={`${onEdit ? "Edit" : "View"} details for ${transaction.title}`} className="hidden size-6 cursor-pointer items-center justify-center rounded text-fg-muted transition-colors hover:bg-bg-secondary hover:text-fg focus-visible:outline-2 focus-visible:outline-fg @min-[880px]:flex">
                    {onEdit ? <Pencil size={14} /> : <Eye size={14} />}
                  </button>
                </li>
              );
            })}
          </ul>
          </div>
        </section>
      ))}
    </div>
  );
}
