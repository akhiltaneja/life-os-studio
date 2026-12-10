"use client";

import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { DEFAULT_FINANCE_TAG_COLOR, getTransactions, getAccounts, getAllTags } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD, formatCurrency, formatINR, formatDate, avatarGradient } from "@/lib/utils";
import { CATEGORY_META } from "@/lib/types";
import type { Transaction, Account, FinanceTag } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatCard } from "@/components/ui/StatCard";
import { ArrowLeftIconC as ArrowLeft, TrendingDownIconC as TrendingDown, CalendarIconC as Calendar, HashIconC as Hash, ArrowDownLeftIconC as ArrowDownLeft, ArrowUpRightIconC as ArrowUpRight, ArrowRightLeftIconC as ArrowRightLeft, PlusIcon as Plus } from "@/components/ui/Icons";
import { PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { openAddExpense } from "@/components/AddExpenseModal";
import { EditExpenseModal } from "@/components/EditExpenseModal";
import { Edit2 } from "lucide-react";
import { Suspense } from "react";

function AnalysisContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const categoryFilter = searchParams.get("category");
  const tagFilter = searchParams.get("tag");

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [allTags, setAllTags] = useState<FinanceTag[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  useEffect(() => {
    if (!categoryFilter && !tagFilter) {
      router.push("/finance/transactions");
      return;
    }

    setLoading(true);
    Promise.all([getTransactions(), getAccounts(), getUsdToInrRate(), getAllTags()])
      .then(([t, a, r, tags]) => {
        setAccounts(a);
        setRate(r);
        setAllTags(tags);

        let filtered = t;
        if (categoryFilter) {
          filtered = filtered.filter(tx => tx.category === categoryFilter);
        }
        if (tagFilter) {
          filtered = filtered.filter(tx => tx.tags && tx.tags.includes(tagFilter));
        }

        filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setTransactions(filtered);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [categoryFilter, tagFilter, router]);

  const toUSD = (t: Transaction) => (t.currency === "INR" ? t.amount / rate : t.amount);

  const totalAmount = transactions.reduce((acc, t) => acc + (t.type === "expense" ? toUSD(t) : (t.type === "income" ? -toUSD(t) : 0)), 0);
  const totalDisplay = Math.abs(totalAmount);

  // Cumulative Chart Data
  const cumulativeData = useMemo(() => {
    if (transactions.length === 0) return [];

    const sorted = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const groupedByDate = new Map<string, number>();
    sorted.forEach(t => {
      const amt = (t.type === "expense" ? toUSD(t) : (t.type === "income" ? -toUSD(t) : 0));
      groupedByDate.set(t.date, (groupedByDate.get(t.date) || 0) + amt);
    });

    const dates = Array.from(groupedByDate.keys());
    let runningTotal = 0;
    const chartPoints = [];

    // Prepend a zero point on the first date for a smooth start from 0
    if (dates.length > 0) {
      chartPoints.push({
        rawDate: dates[0],
        total: 0,
      });
    }

    dates.forEach(date => {
      runningTotal += groupedByDate.get(date)!;
      chartPoints.push({
        rawDate: date,
        total: runningTotal,
      });
    });

    return chartPoints;
  }, [transactions, rate]);

  // Pie Chart Data (Category Breakdown)
  const categoryData = useMemo(() => {
    const categoryTotals = new Map<string, number>();
    transactions.forEach(t => {
      if (t.type !== "expense") return;
      const amt = toUSD(t);
      categoryTotals.set(t.category, (categoryTotals.get(t.category) || 0) + amt);
    });

    return Array.from(categoryTotals.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [transactions, rate]);

  const topCategoryData = categoryData.length > 0 ? categoryData[0] : null;
  const topCategoryName = topCategoryData ? topCategoryData.name : "N/A";
  const topCategoryAmount = topCategoryData ? formatUSD(topCategoryData.value) : "";
  const avgTxAmount = transactions.length > 0 ? formatUSD(totalDisplay / transactions.length) : "$0.00";

  const getPageTitle = () => {
    if (categoryFilter) return `${CATEGORY_META[categoryFilter]?.icon || "📦"} ${categoryFilter}`;
    if (tagFilter) {
      const tagObj = allTags.find(t => t.name === tagFilter);
      return (
        <span className="flex items-center gap-2">
          <div className="h-4 w-4 rounded-full" style={{ backgroundColor: tagObj?.color || DEFAULT_FINANCE_TAG_COLOR }} />
          {tagFilter}
        </span>
      );
    }
    return "Analysis";
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/finance/transactions" className="p-2 rounded-lg bg-bg-secondary text-fg-muted hover:text-fg transition-colors">
            <ArrowLeft size={16} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-fg flex items-center gap-2">{getPageTitle()}</h1>
            <p className="text-sm text-fg-muted">Trip Dashboard & Analysis</p>
          </div>
        </div>
        {tagFilter && (
          <Button size="sm" onClick={() => openAddExpense(undefined, [tagFilter])} className="shadow-sm">
            <Plus size={14} className="mr-1" /> Add Transaction
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-fg border-t-transparent" />
        </div>
      ) : transactions.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm text-fg-muted">No transactions found for this filter.</p>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Spent"
              value={`${totalAmount >= 0 ? "" : "+"}${formatUSD(totalDisplay)}`}
              sub="Overall expenditure"
              icon={TrendingDown}
              iconBg="bg-accent/10"
              iconColor="text-accent-foreground"
            />
            <StatCard
              label="Top Category"
              value={topCategoryName}
              sub={topCategoryAmount}
              icon={Hash}
            />
            <StatCard
              label="Avg / Transaction"
              value={avgTxAmount}
              sub="Average expense size"
              icon={TrendingDown}
            />
             <StatCard
              label="Transactions"
              value={String(transactions.length)}
              sub="Total recorded"
              icon={Hash}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Cumulative Area Chart */}
            <Card className="lg:col-span-2 overflow-hidden flex flex-col">
              <div className="mb-6">
                <h2 className="text-base font-semibold text-fg">Cumulative Spending History</h2>
                <p className="text-sm text-fg-muted">Your total expenses accumulated over time.</p>
              </div>
              {cumulativeData.length > 0 ? (
                <div className="h-[280px] w-full -ml-4 -mr-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={cumulativeData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-light)" opacity={0.5} />
                      <XAxis
                        dataKey="rawDate"
                        tick={{ fontSize: 11, fill: 'var(--fg-muted)' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => {
                           const d = new Date(v);
                           return `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`;
                        }}
                        dy={10}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--fg-muted)' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `$${v}`}
                        dx={-10}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            const d = new Date(label);
                            const formattedDate = `${d.getDate().toString().padStart(2, '0')} ${d.toLocaleString('default', { month: 'short' })}, ${d.toLocaleString('default', { weekday: 'short' })}`;
                            return (
                              <div className="bg-[#1a1a1a] dark:bg-zinc-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-center border border-white/10 shadow-black/20">
                                <p className="font-bold text-base m-0 leading-tight">{formatUSD(payload[0].value as number)}</p>
                                <p className="text-[10px] text-white/70 m-0 mt-0.5">{formattedDate}</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                        cursor={{ stroke: 'var(--fg-muted)', strokeWidth: 1, strokeDasharray: '4 4' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        stroke="#8b5cf6"
                        strokeWidth={3}
                        fillOpacity={1}
                        fill="url(#colorTotal)"
                        activeDot={{ r: 6, fill: "#1a1a1a", stroke: "#8b5cf6", strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <p className="text-sm text-fg-muted">No expense data to chart.</p>
                </div>
              )}
            </Card>

            {/* Category Pie Chart */}
            <Card className="flex flex-col">
              <div className="mb-2">
                <h2 className="text-base font-semibold text-fg">Spending by Category</h2>
                <p className="text-sm text-fg-muted">Distribution of expenses.</p>
              </div>
              {categoryData.length > 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center">
                  <div className="h-[240px] w-full relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                        <Pie
                          data={categoryData}
                          cx="50%"
                          cy="50%"
                          innerRadius="65%"
                          outerRadius="90%"
                          paddingAngle={3}
                          stroke="none"
                          dataKey="value"
                        >
                          {categoryData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={CATEGORY_META[entry.name]?.color || "#8b5cf6"} />
                          ))}
                        </Pie>
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              return (
                                <div className="bg-[#1a1a1a] dark:bg-zinc-900 text-white px-3 py-2 rounded-lg shadow-xl flex items-center gap-2 border border-white/10">
                                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: payload[0].payload.fill }} />
                                  <span className="text-sm font-medium">{payload[0].name}: {formatUSD(payload[0].value as number)}</span>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="text-center mt-1">
                        <p className="text-2xl font-bold text-fg tracking-tight">{formatUSD(totalDisplay)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Custom Legend */}
                  <div className="w-full mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2">
                    {categoryData.map((entry) => {
                      const percentage = ((entry.value / totalDisplay) * 100).toFixed(1);
                      return (
                        <div key={entry.name} className="flex items-center gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CATEGORY_META[entry.name]?.color || "#8b5cf6" }} />
                          <span className="text-[11px] font-medium text-fg-muted">{entry.name} <span className="text-fg opacity-80">{percentage}%</span></span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center">
                  <p className="text-sm text-fg-muted">No category data.</p>
                </div>
              )}
            </Card>
          </div>

          <Card>
            <h2 className="text-sm font-semibold text-fg mb-4">Filtered Transactions</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {["", "Transaction", "Category", ...(tagFilter ? [] : ["Account"]), tagFilter?.toLowerCase() === "vietnam" ? "VND / INR" : "Amount", ...(tagFilter?.toLowerCase() === "vietnam" ? ["USD"] : []), "Actions"].map((h) => {
                      const isRightAligned = h === "Amount" || h === "VND / INR" || h === "USD";
                      return (
                        <th key={h} className={`px-4 py-2.5 text-[11px] font-medium text-fg-muted ${isRightAligned ? 'text-right' : 'text-left'}`}>{h}</th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => {
                    const acc = accounts.find((a) => a.id === t.account_id);
                    const isIncome = t.type === "income";
                    return (
                      <tr key={t.id} className="border-b border-border-light hover:bg-bg-secondary/50 transition-colors group">
                        <td className="px-4 py-3">
                          <div className="relative">
                            <div className="h-9 w-9 rounded-full" style={{ background: avatarGradient(t.title) }} />
                            <div className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full ${t.type === "transfer" ? "bg-blue-100 dark:bg-blue-500/20" : isIncome ? "bg-emerald-100 dark:bg-emerald-500/20" : "bg-orange-100 dark:bg-orange-500/20"}`}>
                              {t.type === "transfer" ? <ArrowRightLeft size={8} className="text-blue-500" /> : isIncome ? <ArrowDownLeft size={8} className="text-green" /> : <ArrowUpRight size={8} className="text-orange-500" />}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-fg">{t.title}</p>
                          <div className="flex items-center gap-1.5">
                            <p className="text-[11px] text-fg-muted">{formatDate(t.date)}</p>
                            {!tagFilter && t.tags && t.tags.length > 0 && t.tags.map((tagName) => {
                              const tagObj = allTags.find(x => x.name === tagName);
                              const color = tagObj?.color || DEFAULT_FINANCE_TAG_COLOR;
                              return (
                                <Link href={`/finance/analysis?tag=${encodeURIComponent(tagName)}`} key={tagName} className="inline-block rounded-full px-1.5 py-0 text-[9px] font-medium hover:opacity-80 transition-opacity" style={{ backgroundColor: color + "20", color: color }}>
                                  {tagName}
                                </Link>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Link href={`/finance/analysis?category=${encodeURIComponent(t.category)}`} className="text-xs text-fg-muted hover:text-fg hover:underline transition-colors">
                            {CATEGORY_META[t.category]?.icon ?? "📦"} {t.category}
                          </Link>
                        </td>
                        {!tagFilter && (
                          <td className="px-4 py-3 text-xs text-fg-muted">{acc?.name ?? "—"}</td>
                        )}

                        {tagFilter?.toLowerCase() === "vietnam" ? (
                          <>
                            <td className="px-4 py-3 text-right">
                              <span className={`text-sm font-semibold ${isIncome ? "text-green" : t.type === "transfer" ? "text-fg-muted" : "text-fg"}`}>
                                {t.type === "transfer" ? "" : (isIncome ? "+" : "")}{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'VND' }).format((t.currency === "INR" ? t.amount : t.amount * rate) * 303.03)}
                              </span>
                              <p className="text-[10px] text-fg-muted font-medium">{formatINR(t.currency === "INR" ? t.amount : t.amount * rate)}</p>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className={`text-sm font-semibold ${isIncome ? "text-green" : t.type === "transfer" ? "text-fg-muted" : "text-fg"}`}>
                                {formatUSD(toUSD(t))}
                              </span>
                            </td>
                          </>
                        ) : (
                          <td className="px-4 py-3 text-right">
                            <span className={`text-sm font-semibold ${isIncome ? "text-green" : t.type === "transfer" ? "text-fg-muted" : "text-fg"}`}>
                              {t.type === "transfer" ? "" : (isIncome ? "+" : "")}{formatCurrency(t.amount, t.currency)}
                            </span>
                            {t.currency === "INR" ? (
                              <p className="text-[9px] text-fg-muted">{formatUSD(toUSD(t))}</p>
                            ) : (
                              <p className="text-[9px] text-fg-muted">{formatINR(t.amount * rate)}</p>
                            )}
                          </td>
                        )}

                        <td className="px-4 py-3">
                           <button
                             onClick={(e) => {
                               e.preventDefault();
                               e.stopPropagation();
                               setEditingTransaction(t);
                             }}
                             className="p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg rounded-md transition-colors opacity-0 group-hover:opacity-100"
                           >
                             <Edit2 size={14} />
                           </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <EditExpenseModal
            transaction={editingTransaction}
            onClose={() => setEditingTransaction(null)}
          />
        </>
      )}
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={
      <div className="flex h-32 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-fg border-t-transparent" />
      </div>
    }>
      <AnalysisContent />
    </Suspense>
  );
}
