"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, CalendarDays, ReceiptText, Wallet } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MonthPicker } from "@/components/finance/MonthPicker";
import { Card } from "@/components/ui/Card";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import {
  buildCategoryMonthlySpend,
  formatMonthLabel,
  getAvailableMonths,
  toInr,
} from "@/lib/finance-dashboard";
import { getAccounts, getBudgets, getTransactions } from "@/lib/supabase";
import { CATEGORY_META } from "@/lib/types";
import type { Account, Budget, Transaction } from "@/lib/types";
import { avatarGradient, formatCurrency, formatDate, formatINR } from "@/lib/utils";

function shortInr(value: number) {
  if (Math.abs(value) >= 10_000_000) return `₹${(value / 10_000_000).toFixed(1)}Cr`;
  if (Math.abs(value) >= 100_000) return `₹${(value / 100_000).toFixed(1)}L`;
  if (Math.abs(value) >= 1_000) return `₹${Math.round(value / 1_000)}k`;
  return formatINR(value);
}

function LoadingState() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="size-8 animate-spin rounded-full border-2 border-fg border-t-transparent" />
    </div>
  );
}

function CategoryDetailContent() {
  const { name } = useParams<{ name: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const category = decodeURIComponent(name);
  const requestedMonth = searchParams.get("month") ?? "";
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [rate, setRate] = useState(85);
  const [monthOverride, setMonthOverride] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAccounts(), getTransactions(), getBudgets(), getUsdToInrRate()])
      .then(([nextAccounts, nextTransactions, budgets, nextRate]) => {
        setAccounts(nextAccounts);
        setTransactions(nextTransactions);
        setBudget(budgets.find((item) => item.category === category) ?? null);
        setRate(nextRate);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [category]);

  const categoryTransactions = useMemo(
    () => transactions.filter((transaction) => transaction.category === category),
    [category, transactions],
  );
  const months = useMemo(() => getAvailableMonths(categoryTransactions), [categoryTransactions]);
  const selectedMonth = monthOverride && months.includes(monthOverride)
    ? monthOverride
    : requestedMonth && months.includes(requestedMonth)
      ? requestedMonth
      : months[0] ?? requestedMonth;
  const accountById = useMemo(
    () => new Map(accounts.map((account) => [account.id, account])),
    [accounts],
  );
  const expenseTransactions = useMemo(
    () => categoryTransactions.filter((transaction) => transaction.type === "expense"),
    [categoryTransactions],
  );
  const selectedExpenses = useMemo(
    () => expenseTransactions.filter((transaction) => transaction.date.startsWith(selectedMonth)),
    [expenseTransactions, selectedMonth],
  );
  const monthlySpend = useMemo(
    () => buildCategoryMonthlySpend(categoryTransactions, category, rate),
    [category, categoryTransactions, rate],
  );
  const transactionGroups = useMemo(
    () => getAvailableMonths(categoryTransactions).map((month) => ({
      month,
      transactions: categoryTransactions
        .filter((transaction) => transaction.date.startsWith(month))
        .sort((left, right) => right.date.localeCompare(left.date)),
    })),
    [categoryTransactions],
  );

  const selectedMonthSpent = selectedExpenses.reduce(
    (total, transaction) => total + toInr(transaction.amount, transaction.currency, rate),
    0,
  );
  const allTimeSpent = expenseTransactions.reduce(
    (total, transaction) => total + toInr(transaction.amount, transaction.currency, rate),
    0,
  );
  const activeMonths = monthlySpend.filter(({ transactionCount }) => transactionCount > 0).length;
  const averageMonthlySpend = activeMonths > 0 ? allTimeSpent / activeMonths : 0;
  const budgetPercentage = budget && budget.monthly_limit > 0
    ? Math.round((selectedMonthSpent / budget.monthly_limit) * 100)
    : 0;
  const meta = CATEGORY_META[category] ?? { icon: "📦", color: "#64748b" };
  const chartData = monthlySpend.map((item) => ({
    ...item,
    label: new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(
      new Date(`${item.month}-01T00:00:00Z`),
    ),
  }));

  const changeMonth = (month: string) => {
    setMonthOverride(month);
    router.replace(`/finance/categories/${encodeURIComponent(category)}?month=${month}`, { scroll: false });
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="grid size-9 cursor-pointer place-items-center rounded-full border border-border text-fg-muted transition hover:bg-bg-secondary hover:text-fg"
            aria-label="Back to finance overview"
          >
            <ArrowLeft className="size-4" />
          </button>
          <span
            className="grid size-12 place-items-center rounded-2xl text-xl"
            style={{ backgroundColor: `${meta.color}20` }}
          >
            {meta.icon}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-muted">Category analysis</p>
            <h1 className="text-2xl font-black tracking-tight text-fg">{category}</h1>
            <p className="text-xs text-fg-muted">{categoryTransactions.length} transactions across {transactionGroups.length} months</p>
          </div>
        </div>
        {months.length > 0 && (
          <MonthPicker months={months} value={selectedMonth} onChange={changeMonth} />
        )}
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="rounded-[1.4rem] p-5">
          <div className="flex items-center gap-2 text-fg-muted">
            <CalendarDays className="size-4" />
            <p className="text-xs font-semibold">{formatMonthLabel(selectedMonth)}</p>
          </div>
          <p className="mt-2 text-2xl font-black tracking-tight text-fg">{formatINR(selectedMonthSpent)}</p>
          <p className="mt-1 text-xs text-fg-muted">{selectedExpenses.length} expenses</p>
          {budget && (
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-[11px] text-fg-muted">
                <span>{budgetPercentage}% of budget</span>
                <span>{formatINR(budget.monthly_limit)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-bg-secondary">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(budgetPercentage, 100)}%`, backgroundColor: budgetPercentage > 100 ? "#ef4444" : meta.color }}
                />
              </div>
            </div>
          )}
        </Card>
        <Card className="rounded-[1.4rem] p-5">
          <div className="flex items-center gap-2 text-fg-muted">
            <Wallet className="size-4" />
            <p className="text-xs font-semibold">All-time spending</p>
          </div>
          <p className="mt-2 text-2xl font-black tracking-tight text-fg">{formatINR(allTimeSpent)}</p>
          <p className="mt-1 text-xs text-fg-muted">{expenseTransactions.length} expenses recorded</p>
        </Card>
        <Card className="rounded-[1.4rem] p-5">
          <div className="flex items-center gap-2 text-fg-muted">
            <ReceiptText className="size-4" />
            <p className="text-xs font-semibold">Average active month</p>
          </div>
          <p className="mt-2 text-2xl font-black tracking-tight text-fg">{formatINR(averageMonthlySpend)}</p>
          <p className="mt-1 text-xs text-fg-muted">Across {activeMonths} active months</p>
        </Card>
      </section>

      <Card className="rounded-[1.5rem] p-5 sm:p-6">
        <div>
          <p className="text-lg font-black text-fg">Monthly spending</p>
          <p className="text-xs text-fg-muted">Category expenses in INR over the last {chartData.length} months</p>
        </div>
        {chartData.length > 0 ? (
          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--fg-muted)" }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "var(--fg-muted)" }} tickFormatter={shortInr} width={48} />
                <Tooltip
                  cursor={{ fill: "var(--bg-secondary)" }}
                  formatter={(value) => [formatINR(Number(value)), "Spent"]}
                  labelFormatter={(label) => String(label)}
                  contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }}
                />
                <Bar dataKey="spent" fill={meta.color} radius={[6, 6, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="grid min-h-48 place-items-center text-sm text-fg-muted">No spending history for this category</div>
        )}
      </Card>

      <Card className="overflow-hidden rounded-[1.5rem] p-0">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <p className="text-lg font-black text-fg">All transactions</p>
          <p className="text-xs text-fg-muted">Every transaction filed under {category}</p>
        </div>
        {transactionGroups.length > 0 ? (
          <div>
            {transactionGroups.map((group) => {
              const groupExpenses = group.transactions
                .filter((transaction) => transaction.type === "expense")
                .reduce((total, transaction) => total + toInr(transaction.amount, transaction.currency, rate), 0);

              return (
                <section key={group.month}>
                  <div className="flex items-center justify-between border-b border-border bg-bg-secondary/50 px-5 py-2.5 text-xs font-semibold text-fg-muted sm:px-6">
                    <span>{formatMonthLabel(group.month)}</span>
                    <span>{group.transactions.length} transactions · {formatINR(groupExpenses)}</span>
                  </div>
                  <div className="divide-y divide-border">
                    {group.transactions.map((transaction) => {
                      const isIncome = transaction.type === "income";
                      const account = accountById.get(transaction.account_id);
                      const amountInr = toInr(transaction.amount, transaction.currency, rate);

                      return (
                        <div key={transaction.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                          <span
                            className="grid size-10 shrink-0 place-items-center rounded-full text-xs font-black text-white"
                            style={{ background: avatarGradient(transaction.title) }}
                          >
                            {transaction.title.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-bold text-fg">{transaction.title}</p>
                              <span className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${isIncome ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"}`}>
                                {isIncome ? "Income" : "Expense"}
                              </span>
                            </div>
                            <p className="truncate text-xs text-fg-muted">
                              {formatDate(transaction.date)} · {account?.icon} {account?.name ?? "Account"}
                              {transaction.notes ? ` · ${transaction.notes}` : ""}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className={`text-sm font-black ${isIncome ? "text-emerald-600 dark:text-emerald-400" : "text-fg"}`}>
                              {isIncome ? "+" : "−"}{formatCurrency(transaction.amount, transaction.currency)}
                            </p>
                            {transaction.currency !== "INR" && <p className="text-[11px] text-fg-muted">{formatINR(amountInr)}</p>}
                          </div>
                          <span className={`hidden size-8 shrink-0 place-items-center rounded-full sm:grid ${isIncome ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"}`}>
                            {isIncome ? <ArrowDownLeft className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid min-h-44 place-items-center text-sm text-fg-muted">No transactions yet</div>
        )}
      </Card>
    </div>
  );
}

export default function CategoryDetailPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <CategoryDetailContent />
    </Suspense>
  );
}
