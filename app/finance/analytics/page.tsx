"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { getTransactions } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD, getMonthKey } from "@/lib/utils";
import { CATEGORY_META } from "@/lib/types";
import type { Transaction } from "@/lib/types";
import { DollarSignIconC as DollarSign, TrendingDownIconC as TrendingDown, PercentIconC as Percent, ArrowUpRightIconC as ArrowUpRight } from "@/components/ui/Icons";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
  BarChart, Bar,
} from "recharts";
import { format, parseISO, startOfMonth } from "date-fns";

export default function AnalyticsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getTransactions(), getUsdToInrRate()])
      .then(([t, r]) => { setTransactions(t); setRate(r); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const toUSD = (t: Transaction) => t.currency === "INR" ? t.amount / rate : t.amount;

  const totalIncome = transactions.filter((t) => t.type === "income").reduce((s, t) => s + toUSD(t), 0);
  const totalExpenses = transactions.filter((t) => t.type === "expense").reduce((s, t) => s + toUSD(t), 0);
  const savingsRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 100) : 0;

  // Top category
  const catSpend: Record<string, number> = {};
  transactions.filter((t) => t.type === "expense").forEach((t) => { catSpend[t.category] = (catSpend[t.category] ?? 0) + toUSD(t); });
  const topCat = Object.entries(catSpend).sort((a, b) => b[1] - a[1])[0];

  // Monthly data
  const monthlyMap: Record<string, { income: number; expenses: number }> = {};
  transactions.forEach((t) => {
    const key = format(startOfMonth(parseISO(t.date)), "MMM");
    if (!monthlyMap[key]) monthlyMap[key] = { income: 0, expenses: 0 };
    const inr = toUSD(t);
    if (t.type === "income") monthlyMap[key].income += inr;
    if (t.type === "expense") monthlyMap[key].expenses += inr;
  });
  const months = Object.entries(monthlyMap).map(([month, v]) => ({ month, ...v, net: v.income - v.expenses })).slice(-12);

  // Pie
  const pieData = Object.entries(catSpend).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 7);

  // Monthly summary table
  const monthlyTable: Record<string, { income: number; expenses: number }> = {};
  transactions.forEach((t) => {
    const key = format(startOfMonth(parseISO(t.date)), "MMM");
    if (!monthlyTable[key]) monthlyTable[key] = { income: 0, expenses: 0 };
    if (t.type === "income") monthlyTable[key].income += toUSD(t);
    if (t.type === "expense") monthlyTable[key].expenses += toUSD(t);
  });
  const tableRows = Object.entries(monthlyTable).map(([month, v]) => ({
    month, income: v.income, expenses: v.expenses, net: v.income - v.expenses, rate: v.income > 0 ? Math.round(((v.income - v.expenses) / v.income) * 100) : 0,
  }));

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-lg font-semibold text-fg">Analytics</p>
        <p className="text-xs text-fg-muted">Financial insights & trends</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Income" value={formatUSD(totalIncome)} sub="Last year" icon={DollarSign} iconBg="bg-emerald-50 dark:bg-emerald-500/10" iconColor="text-emerald-500" />
        <StatCard label="Total Expenses" value={formatUSD(totalExpenses)} sub={`Avg. ${formatUSD(totalExpenses / Math.max(1, months.length))}/month`} icon={TrendingDown} iconBg="bg-red-50 dark:bg-red-500/10" iconColor="text-red-500" />
        <StatCard label="Savings Rate" value={`${savingsRate}%`} sub={`Saved ${formatUSD(totalIncome - totalExpenses)} total`} icon={Percent} iconBg="bg-purple-50 dark:bg-purple-500/10" iconColor="text-purple-500" />
        <StatCard label="Top Category" value={topCat ? formatUSD(topCat[1]) : "—"} sub={topCat?.[0] ?? "—"} icon={ArrowUpRight} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <p className="mb-1 text-sm font-semibold text-fg">Income vs Expenses</p>
          <p className="mb-4 text-xs text-fg-muted">Monthly cash flow overview</p>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={months}>
              <defs>
                <linearGradient id="ig" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
                <linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.1} /><stop offset="95%" stopColor="#ef4444" stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} formatter={(v) => formatUSD(Number(v))} />
              <Area type="monotone" dataKey="income" stroke="#3b82f6" fill="url(#ig)" strokeWidth={2} />
              <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#eg)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <p className="mb-1 text-sm font-semibold text-fg">Spending by Category</p>
          <p className="mb-4 text-xs text-fg-muted">This month&apos;s breakdown</p>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                  {pieData.map((d) => <Cell key={d.name} fill={CATEGORY_META[d.name]?.color ?? "#64748b"} />)}
                </Pie>
                <Legend iconType="circle" iconSize={6} wrapperStyle={{ fontSize: 10 }} />
                <Tooltip formatter={(v) => formatUSD(Number(v))} contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="py-16 text-center text-sm text-fg-muted">No data</p>}
        </Card>
      </div>

      {/* Monthly net savings */}
      {months.length > 0 && (
        <Card>
          <p className="mb-1 text-sm font-semibold text-fg">Monthly Net Savings</p>
          <p className="mb-4 text-xs text-fg-muted">Income minus expenses per month</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={months} barSize={24}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} formatter={(v) => formatUSD(Number(v))} />
              <Bar dataKey="net" radius={[6, 6, 0, 0]}>
                {months.map((m, i) => <Cell key={i} fill={m.net >= 0 ? "#22c55e" : "#ef4444"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Monthly Summary Table */}
      {tableRows.length > 0 && (
        <Card>
          <p className="mb-1 text-sm font-semibold text-fg">Monthly Summary Table</p>
          <p className="mb-4 text-xs text-fg-muted">Detailed month-by-month breakdown</p>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  {["Month", "Income", "Expenses", "Net", "Rate"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[11px] font-medium text-fg-muted">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((r) => (
                  <tr key={r.month} className="border-b border-border-light">
                    <td className="px-4 py-3 text-sm font-semibold text-fg">{r.month}</td>
                    <td className="px-4 py-3 text-sm font-medium text-green">+{formatUSD(r.income)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-red">-{formatUSD(r.expenses)}</td>
                    <td className="px-4 py-3 text-sm font-medium" style={{ color: r.net >= 0 ? "var(--green)" : "var(--red)" }}>
                      {r.net >= 0 ? "+" : ""}{formatUSD(r.net)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-bg-secondary overflow-hidden">
                          <div className="h-full rounded-full bg-fg" style={{ width: `${Math.min(100, r.rate)}%` }} />
                        </div>
                        <span className="text-xs text-fg-muted w-8">{r.rate}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
