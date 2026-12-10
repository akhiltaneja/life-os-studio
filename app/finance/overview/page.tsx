"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, ChevronRight, Landmark, Plus } from "lucide-react";
import { AccountsList } from "@/components/finance/AccountsList";
import { ActiveLoansList } from "@/components/finance/ActiveLoansList";
import { InvestmentsList } from "@/components/finance/InvestmentsList";
import { MonthPicker } from "@/components/finance/MonthPicker";
import { openAddExpense } from "@/components/AddExpenseModal";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  formatMonthLabel,
  filterCryptoWithdrawalsByPeriod,
  getAvailableMonths,
  getCryptoWithdrawals,
  getLatestMonth,
  toInr,
} from "@/lib/finance-dashboard";
import type { WithdrawalPeriod } from "@/lib/finance-dashboard";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { getAccounts, getTransactions, getTransfers } from "@/lib/supabase";
import { CATEGORY_META } from "@/lib/types";
import type { Account, Transaction, Transfer } from "@/lib/types";
import { avatarGradient, formatCurrency, formatDate, formatINR } from "@/lib/utils";

type ActivityRow = {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  incoming: boolean;
  color: string;
};

const WITHDRAWAL_PERIODS: { value: WithdrawalPeriod; label: string }[] = [
  { value: "all", label: "All" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This year" },
];

function signedInr(value: number, includePlus = false) {
  const sign = value < 0 ? "−" : includePlus && value > 0 ? "+" : "";
  return `${sign}${formatINR(Math.abs(value))}`;
}

export default function OverviewPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [rate, setRate] = useState(85);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [withdrawalPeriod, setWithdrawalPeriod] = useState<WithdrawalPeriod>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAccounts(), getTransactions(), getTransfers(), getUsdToInrRate()])
      .then(([nextAccounts, nextTransactions, nextTransfers, nextRate]) => {
        setAccounts(nextAccounts);
        setTransactions(nextTransactions);
        setTransfers(nextTransfers);
        setRate(nextRate);
        setSelectedMonth((current) => current || getLatestMonth(nextTransactions, nextTransfers));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const months = useMemo(() => getAvailableMonths(transactions, transfers), [transactions, transfers]);
  const monthTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.date.startsWith(selectedMonth)),
    [transactions, selectedMonth],
  );
  const accountById = useMemo(
    () => new Map(accounts.map((account) => [account.id, account])),
    [accounts],
  );
  const cryptoWithdrawals = useMemo(
    () => getCryptoWithdrawals(accounts, transfers, rate),
    [accounts, transfers, rate],
  );
  const filteredCryptoWithdrawals = useMemo(
    () => filterCryptoWithdrawalsByPeriod(cryptoWithdrawals, withdrawalPeriod),
    [cryptoWithdrawals, withdrawalPeriod],
  );

  const incoming = monthTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((total, transaction) => total + toInr(transaction.amount, transaction.currency, rate), 0);
  const outgoing = monthTransactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((total, transaction) => total + toInr(transaction.amount, transaction.currency, rate), 0);
  const left = incoming - outgoing;
  const filteredCryptoDeposits = filteredCryptoWithdrawals.reduce(
    (total, withdrawal) => total + withdrawal.depositedInr,
    0,
  );
  const filteredCryptoSold = filteredCryptoWithdrawals.reduce(
    (total, { transfer }) => total + transfer.from_amount,
    0,
  );
  const withdrawalPeriodLabel = WITHDRAWAL_PERIODS.find(({ value }) => value === withdrawalPeriod)?.label ?? "All";

  const categorySpend = Object.entries(
    monthTransactions
      .filter((transaction) => transaction.type === "expense")
      .reduce<Record<string, number>>((totals, transaction) => {
        totals[transaction.category] = (totals[transaction.category] ?? 0) + toInr(transaction.amount, transaction.currency, rate);
        return totals;
      }, {}),
  )
    .map(([category, amount]) => ({ category, amount }))
    .sort((leftCategory, rightCategory) => rightCategory.amount - leftCategory.amount)
    .slice(0, 6);

  const activity: ActivityRow[] = [
    ...monthTransactions.map((transaction) => ({
      id: transaction.id,
      date: transaction.date,
      title: transaction.title,
      subtitle: `${accountById.get(transaction.account_id)?.name ?? "Account"} · ${transaction.category}`,
      amount: toInr(transaction.amount, transaction.currency, rate),
      incoming: transaction.type === "income",
      color: CATEGORY_META[transaction.category]?.color ?? avatarGradient(transaction.title),
    })),
    ...transfers
      .filter((transfer) => transfer.date.startsWith(selectedMonth))
      .map((transfer) => ({
        id: `transfer-${transfer.id}`,
        date: transfer.date,
        title: "Account transfer",
        subtitle: `${accountById.get(transfer.from_account_id)?.name ?? "Account"} → ${accountById.get(transfer.to_account_id)?.name ?? "Account"}`,
        amount: toInr(transfer.from_amount, accountById.get(transfer.from_account_id)?.currency ?? "INR", rate),
        incoming: false,
        color: "#64748b",
      })),
  ]
    .sort((leftActivity, rightActivity) => rightActivity.date.localeCompare(leftActivity.date))
    .slice(0, 8);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-2 border-fg border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1>Finance overview</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {months.length > 0 && <MonthPicker months={months} value={selectedMonth} onChange={setSelectedMonth} />}
          <Button onClick={() => openAddExpense()}>
            <Plus className="size-4" /> Add transaction
          </Button>
        </div>
      </header>

      <AccountsList month={selectedMonth} />

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Landmark className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-fg">Crypto withdrawals</h2>
              <p className="text-xs text-fg-muted">P2P proceeds deposited into bank accounts · excluded from income and expenses</p>
            </div>
          </div>
          <Link href="/finance/transactions" className="text-xs font-bold text-fg-muted transition hover:text-fg">
            View transfer ledger →
          </Link>
        </div>

        <div className="flex gap-2 overflow-x-auto border-b border-border px-5 py-3 sm:px-6">
          {WITHDRAWAL_PERIODS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setWithdrawalPeriod(value)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${withdrawalPeriod === value ? "bg-fg text-bg" : "bg-bg-secondary text-fg-muted hover:text-fg"}`}
              aria-pressed={withdrawalPeriod === value}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid gap-px bg-border sm:grid-cols-3">
          <div className="bg-bg p-5 sm:px-6">
            <p className="text-xs font-semibold text-fg-muted">{withdrawalPeriodLabel} received</p>
            <p className="mt-1 text-2xl font-black tracking-tight text-fg">{formatINR(filteredCryptoDeposits)}</p>
            <p className="mt-1 text-xs text-fg-muted">Actual bank deposits</p>
          </div>
          <div className="bg-bg p-5 sm:px-6">
            <p className="text-xs font-semibold text-fg-muted">USDT sold</p>
            <p className="mt-1 text-2xl font-black tracking-tight text-fg">{formatCurrency(filteredCryptoSold, "USD")}</p>
            <p className="mt-1 text-xs text-fg-muted">For the selected period</p>
          </div>
          <div className="bg-bg p-5 sm:px-6">
            <p className="text-xs font-semibold text-fg-muted">Withdrawal count</p>
            <p className="mt-1 text-2xl font-black tracking-tight text-fg">{filteredCryptoWithdrawals.length}</p>
            <p className="mt-1 text-xs text-fg-muted">Crypto-to-bank P2P transfers</p>
          </div>
        </div>

        {filteredCryptoWithdrawals.length > 0 ? (
          <div>
            <div className="flex items-center justify-between border-y border-border bg-bg-secondary/50 px-5 py-2.5 text-xs font-semibold text-fg-muted sm:px-6">
              <span>{withdrawalPeriodLabel} withdrawals</span>
              <span>{filteredCryptoWithdrawals.length} {filteredCryptoWithdrawals.length === 1 ? "transaction" : "transactions"}</span>
            </div>
            <div className="divide-y divide-border">
              {filteredCryptoWithdrawals.map(({ transfer, sourceAccount, destinationAccount, depositedInr }) => {
                const effectiveRate = transfer.exchange_rate
                  ?? (transfer.from_amount > 0 ? transfer.to_amount / transfer.from_amount : null);

                return (
                  <div key={transfer.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <ArrowDownLeft className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-fg">
                        <span className="truncate">{sourceAccount.name}</span>
                        <ArrowRight className="size-3.5 shrink-0 text-fg-muted" />
                        <span className="truncate">{destinationAccount.name}</span>
                      </div>
                      <p className="truncate text-xs text-fg-muted">
                        {formatDate(transfer.date)} · {formatCurrency(transfer.from_amount, sourceAccount.currency)} sold
                        {effectiveRate ? ` · ₹${effectiveRate.toLocaleString("en-IN", { maximumFractionDigits: 2 })} / USDT` : ""}
                        {transfer.notes ? ` · ${transfer.notes}` : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">+{formatINR(depositedInr)}</p>
                      <p className="text-[11px] text-fg-muted">bank deposit</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid min-h-28 place-items-center px-5 text-center text-sm text-fg-muted">
            No crypto-to-bank withdrawals in this period
          </div>
        )}
      </Card>

      <section>
        <Card className="rounded-[1.75rem] p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-fg">Cash flow</h2>
              <p className="text-xs text-fg-muted">{formatMonthLabel(selectedMonth)}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${left >= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
              {signedInr(left, true)} left
            </span>
          </div>
          <div className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-3">
            <div className="flex items-center justify-between bg-card p-4 sm:block sm:p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-emerald-500/10 text-emerald-500"><ArrowDownLeft className="size-4" /></span>
                <span className="text-sm font-medium text-fg-muted">Incoming</span>
              </div>
              <span className="font-bold text-fg sm:mt-3 sm:block sm:text-xl">{formatINR(incoming)}</span>
            </div>
            <div className="flex items-center justify-between bg-card p-4 sm:block sm:p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-rose-500/10 text-rose-500"><ArrowUpRight className="size-4" /></span>
                <span className="text-sm font-medium text-fg-muted">Outgoing</span>
              </div>
              <span className="font-bold text-fg sm:mt-3 sm:block sm:text-xl">{formatINR(outgoing)}</span>
            </div>
            <div className="flex items-center justify-between bg-card p-4 sm:block sm:p-5">
              <span className="text-sm font-medium text-fg-muted">Left to save</span>
              <span className={`font-black sm:mt-3 sm:block sm:text-xl ${left >= 0 ? "text-emerald-500" : "text-rose-500"}`}>{signedInr(left)}</span>
            </div>
          </div>
          <div className="mt-4 rounded-2xl bg-bg-secondary p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-fg-muted">
              <span>Money used</span>
              <span>{incoming > 0 ? Math.round((outgoing / incoming) * 100) : 0}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full rounded-full bg-fg transition-all" style={{ width: `${Math.min(incoming > 0 ? (outgoing / incoming) * 100 : 0, 100)}%` }} />
            </div>
          </div>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
        <Card className="rounded-[1.5rem] p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold text-fg">Spending summary</h2>
              <p className="text-xs text-fg-muted">Where your money went in {formatMonthLabel(selectedMonth)}</p>
            </div>
            <p className="text-lg font-black text-fg">{formatINR(outgoing)}</p>
          </div>
          {categorySpend.length > 0 ? (
            <div className="mt-6 space-y-4">
              {categorySpend.map(({ category, amount }) => {
                const percentage = outgoing > 0 ? (amount / outgoing) * 100 : 0;
                return (
                  <Link
                    key={category}
                    href={`/finance/categories/${encodeURIComponent(category)}?month=${selectedMonth}`}
                    className="group block rounded-xl px-2 py-1.5 transition hover:bg-bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fg/20"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-4 text-xs">
                      <span className="font-semibold text-fg">{CATEGORY_META[category]?.icon} {category}</span>
                      <span className="flex items-center gap-1 font-semibold text-fg-muted">
                        {formatINR(amount)} · {Math.round(percentage)}%
                        <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-bg-secondary">
                      <div className="h-full rounded-full" style={{ width: `${percentage}%`, backgroundColor: CATEGORY_META[category]?.color ?? "#64748b" }} />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="grid min-h-56 place-items-center text-sm text-fg-muted">No spending recorded in this month</div>
          )}
        </Card>

        <Card className="rounded-[1.5rem] p-0">
          <div className="flex items-center justify-between border-b border-border px-5 py-4 sm:px-6">
            <div>
              <p className="text-lg font-black text-fg">Recent activity</p>
              <p className="text-xs text-fg-muted">Transactions and account transfers</p>
            </div>
            <Link href="/finance/transactions" className="text-xs font-bold text-fg-muted transition hover:text-fg">View all →</Link>
          </div>
          {activity.length > 0 ? (
            <div className="divide-y divide-border">
              {activity.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-black text-white" style={{ background: item.color }}>
                    {item.title.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-fg">{item.title}</p>
                    <p className="truncate text-xs text-fg-muted">{item.subtitle} · {formatDate(item.date)}</p>
                  </div>
                  <span className={`text-sm font-black ${item.incoming ? "text-emerald-500" : "text-fg"}`}>
                    {item.incoming ? "+" : "−"}{formatINR(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid min-h-72 place-items-center text-sm text-fg-muted">No activity in this month</div>
          )}
        </Card>
      </section>

      <InvestmentsList />
      <ActiveLoansList />
    </div>
  );
}
