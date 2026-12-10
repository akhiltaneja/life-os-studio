"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { PencilIconC as Pencil, PlusIcon as Plus, CheckIconC as Check, XIconC as X, TrendingUpIcon as TrendingUp, TrendingDownIconC as TrendingDown, ArrowLeftIconC as ArrowLeft } from "@/components/ui/Icons";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { getAccounts, getTransactions, getTransfers, updateAccount, updateTransaction, deleteTransaction, updateTransfer, deleteTransfer } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD, formatINR, formatCurrency, formatDate, avatarGradient } from "@/lib/utils";
import { CATEGORY_META, CATEGORIES } from "@/lib/types";
import type { Account, Transaction, Transfer, TransactionType, Currency } from "@/lib/types";
import { MonthPicker } from "@/components/finance/MonthPicker";
import { formatMonthLabel, getAvailableMonths, getLatestMonth } from "@/lib/finance-dashboard";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { openAddExpense } from "@/components/AddExpenseModal";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts";
import { format, parseISO, startOfMonth } from "date-fns";

export default function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [allAccounts, setAllAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [rate, setRate] = useState(85);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState("");
  const [editTarget, setEditTarget] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [txForm, setTxForm] = useState({ title: "", amount: "", type: "expense" as TransactionType, category: "Other", account_id: "", currency: "INR" as Currency, date: "", notes: "" });
  const [txSaving, setTxSaving] = useState(false);
  const [editTransferTarget, setEditTransferTarget] = useState<Transfer | null>(null);
  const [deleteTransferTarget, setDeleteTransferTarget] = useState<Transfer | null>(null);
  const [tfForm, setTfForm] = useState({ from_account_id: "", to_account_id: "", amount: "", currency: "INR" as Currency, exchange_rate: "", date: "", notes: "" });
  const [tfSaving, setTfSaving] = useState(false);

  const load = useCallback(() => {
    Promise.all([getAccounts(), getTransactions(), getTransfers(), getUsdToInrRate()])
      .then(([accounts, txns, tfrs, r]) => {
        const acc = accounts.find((a: Account) => a.id === id);
        if (!acc) { router.push("/finance/overview"); return; }
        const accountTransactions = txns.filter((t: Transaction) => t.account_id === id);
        const accountTransfers = tfrs.filter((t: Transfer) => t.from_account_id === id || t.to_account_id === id);
        setAccount(acc);
        setAllAccounts(accounts);
        setTransactions(accountTransactions);
        setTransfers(accountTransfers);
        setSelectedMonth((current) => current || getLatestMonth(accountTransactions, accountTransfers));
        setRate(r);
        setNameVal(acc.name);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  // Listen for transaction-added events
  useEffect(() => {
    const handler = () => load();
    window.addEventListener("transaction-added", handler);
    return () => window.removeEventListener("transaction-added", handler);
  }, [load]);

  const toUSD = (amount: number, currency: string) => currency === "INR" ? amount / rate : amount;



  async function handleSaveName() {
    if (!account || !nameVal.trim()) return;
    await updateAccount(account.id, { name: nameVal.trim() });
    setEditingName(false);
    load();
  }

  function openEditTx(t: Transaction) {
    setTxForm({
      title: t.title, amount: String(t.amount), type: t.type as TransactionType,
      category: t.category, account_id: t.account_id, currency: t.currency as Currency,
      date: t.date, notes: t.notes ?? "",
    });
    setEditTarget(t);
  }

  async function handleEditTx(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setTxSaving(true);
    try {
      await updateTransaction(editTarget.id, {
        title: txForm.title, amount: parseFloat(txForm.amount), currency: txForm.currency,
        type: txForm.type, category: txForm.category, account_id: txForm.account_id,
        date: txForm.date, notes: txForm.notes || undefined,
      });
      setEditTarget(null);
      load();
    } finally { setTxSaving(false); }
  }

  async function handleDeleteTx() {
    if (!deleteTarget) return;
    await deleteTransaction(deleteTarget.id);
    setDeleteTarget(null);
    load();
  }

  function openEditTransfer(tf: Transfer) {
    const fromAcc = allAccounts.find((a) => a.id === tf.from_account_id);
    setTfForm({
      from_account_id: tf.from_account_id,
      to_account_id: tf.to_account_id,
      amount: String(tf.from_amount),
      currency: (fromAcc?.currency ?? "INR") as Currency,
      exchange_rate: tf.exchange_rate ? String(tf.exchange_rate) : rate.toFixed(2),
      date: tf.date,
      notes: tf.notes ?? "",
    });
    setEditTransferTarget(tf);
  }

  function convertCurrency(amount: number, from: string, to: string, exRate: number): number {
    if (from === to) return amount;
    if (from === "INR" && to === "USD") return Math.round((amount / exRate) * 100) / 100;
    if (from === "USD" && to === "INR") return Math.round(amount * exRate * 100) / 100;
    return amount;
  }

  async function handleEditTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!editTransferTarget) return;
    setTfSaving(true);
    try {
      const fromAcc = allAccounts.find((a) => a.id === tfForm.from_account_id);
      const toAcc = allAccounts.find((a) => a.id === tfForm.to_account_id);
      if (!fromAcc || !toAcc) return;
      const enteredAmt = parseFloat(tfForm.amount);
      const exRate = parseFloat(tfForm.exchange_rate) || rate;
      const crossCurrency = fromAcc.currency !== toAcc.currency;

      // Convert entered amount to each account's native currency
      const fromAmt = convertCurrency(enteredAmt, tfForm.currency, fromAcc.currency, exRate);
      const toAmt = convertCurrency(enteredAmt, tfForm.currency, toAcc.currency, exRate);

      await updateTransfer(editTransferTarget.id, editTransferTarget, {
        from_account_id: tfForm.from_account_id,
        to_account_id: tfForm.to_account_id,
        from_amount: fromAmt,
        to_amount: toAmt,
        exchange_rate: crossCurrency ? exRate : null,
        date: tfForm.date,
        notes: tfForm.notes || undefined,
      });
      setEditTransferTarget(null);
      load();
    } finally { setTfSaving(false); }
  }

  async function handleDeleteTransfer() {
    if (!deleteTransferTarget) return;
    await deleteTransfer(deleteTransferTarget.id, deleteTransferTarget);
    setDeleteTransferTarget(null);
    load();
  }

  const inputClass = "w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>;
  if (!account) return null;

  // Compute balance from transactions + transfers (in account's native currency).
  // Cross-currency txs are converted using each tx's stored amount converted via current rate.
  const toAccCurrency = (amount: number, fromCurrency: string) => {
    if (fromCurrency === account.currency) return amount;
    if (fromCurrency === "INR" && account.currency === "USD") return amount / rate;
    if (fromCurrency === "USD" && account.currency === "INR") return amount * rate;
    return amount;
  };
  const txDelta = transactions.reduce((s, t) => {
    const native = toAccCurrency(t.amount, t.currency);
    return s + (t.type === "income" ? native : -native);
  }, 0);
  const transferDelta = transfers.reduce((s, tf) => {
    if (tf.from_account_id === id) return s - tf.from_amount;
    if (tf.to_account_id === id) return s + tf.to_amount;
    return s;
  }, 0);
  const computedBalance = Math.round((txDelta + transferDelta) * 100) / 100;
  const displayedBalance = account.type === "credit_card" ? Math.max(0, -computedBalance) : computedBalance;

  const months = getAvailableMonths(transactions, transfers);
  const monthTx = transactions.filter((t) => t.date.startsWith(selectedMonth));
  const inTransfers = transfers.filter((tf) => tf.to_account_id === id && tf.date.startsWith(selectedMonth));
  const outTransfers = transfers.filter((tf) => tf.from_account_id === id && tf.date.startsWith(selectedMonth));
  const moneyIn =
    monthTx.filter((t) => t.type === "income").reduce((s, t) => s + toAccCurrency(t.amount, t.currency), 0) +
    inTransfers.reduce((s, tf) => s + tf.to_amount, 0);
  const moneyOut =
    monthTx.filter((t) => t.type === "expense").reduce((s, t) => s + toAccCurrency(t.amount, t.currency), 0) +
    outTransfers.reduce((s, tf) => s + tf.from_amount, 0);

  // Category breakdown (this month expenses)
  const catSpend: Record<string, number> = {};
  monthTx.filter((t) => t.type === "expense").forEach((t) => {
    catSpend[t.category] = (catSpend[t.category] ?? 0) + toUSD(t.amount, t.currency);
  });
  const pieData = Object.entries(catSpend)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  const pieTotal = pieData.reduce((s, d) => s + d.value, 0);

  // Monthly spending trend (last 6 months)
  const monthlyMap: Record<string, { income: number; expenses: number }> = {};
  transactions.forEach((t) => {
    const key = format(startOfMonth(parseISO(t.date)), "MMM yy");
    if (!monthlyMap[key]) monthlyMap[key] = { income: 0, expenses: 0 };
    const usd = toUSD(t.amount, t.currency);
    if (t.type === "income") monthlyMap[key].income += usd;
    if (t.type === "expense") monthlyMap[key].expenses += usd;
  });
  const barData = Object.entries(monthlyMap).map(([month, v]) => ({ month, ...v })).slice(-6);

  return (
    <div className="space-y-6">
      {/* Header with back + editable name */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/finance/overview")} className="rounded-lg p-2 text-fg-muted hover:bg-black/5 hover:text-fg cursor-pointer transition-colors" title="Back to accounts">
            <ArrowLeft size={16} />
          </button>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-xl" style={{ backgroundColor: account.color + "20" }}>
            {account.icon}
          </div>
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                className="rounded-lg border border-border bg-bg-secondary px-3 py-1.5 text-lg font-bold text-fg focus:outline-none focus:ring-2 focus:ring-accent/40"
                value={nameVal}
                onChange={(e) => setNameVal(e.target.value)}
                autoFocus
                onKeyDown={(e) => { if (e.key === "Enter") handleSaveName(); if (e.key === "Escape") setEditingName(false); }}
              />
              <button onClick={handleSaveName} className="text-green cursor-pointer" title="Save name"><Check size={16} /></button>
              <button onClick={() => { setEditingName(false); setNameVal(account.name); }} className="text-fg-muted cursor-pointer" title="Cancel"><X size={16} /></button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-fg">{account.name}</h1>
              <button onClick={() => setEditingName(true)} className="text-fg-muted hover:text-fg cursor-pointer" title="Rename account"><Pencil size={13} /></button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {months.length > 0 && <MonthPicker months={months} value={selectedMonth} onChange={setSelectedMonth} compact />}
          <Button size="sm" onClick={() => openAddExpense(account.id)} title="Add expense to this account">
            <Plus size={14} /> Add Expense
          </Button>
        </div>
      </div>

      {/* Balance + stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-[11px] text-fg-muted">{account.type === "credit_card" ? "Outstanding" : "Current Balance"}</p>
          <p className="text-3xl font-bold text-fg mt-1" style={{ color: computedBalance < 0 ? "var(--red)" : undefined }}>
            {displayedBalance < 0 ? "-" : ""}{formatCurrency(Math.abs(displayedBalance), account.currency)}
          </p>
          {account.currency === "INR" && (
            <p className="text-sm text-fg-muted">{formatUSD(toUSD(Math.abs(displayedBalance), account.currency))}</p>
          )}
          <p className="text-[10px] text-fg-muted mt-1 capitalize">{account.type.replace("_", " ")} · {account.currency}</p>
        </Card>
        <Card>
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingUp size={12} className="text-green" />
            <p className="text-[10px] text-fg-muted">Money in · {formatMonthLabel(selectedMonth)}</p>
          </div>
          <p className="text-xl font-bold text-green">+{formatCurrency(moneyIn, account.currency)}</p>
          {inTransfers.length > 0 && (
            <p className="text-[10px] text-fg-muted mt-1">incl. {inTransfers.length} transfer{inTransfers.length > 1 ? "s" : ""} in</p>
          )}
        </Card>
        <Card>
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingDown size={12} className="text-red" />
            <p className="text-[10px] text-fg-muted">Money out · {formatMonthLabel(selectedMonth)}</p>
          </div>
          <p className="text-xl font-bold text-red">-{formatCurrency(moneyOut, account.currency)}</p>
          {outTransfers.length > 0 && (
            <p className="text-[10px] text-fg-muted mt-1">incl. {outTransfers.length} transfer{outTransfers.length > 1 ? "s" : ""} out</p>
          )}
        </Card>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Spending by category pie */}
        {pieData.length > 0 && (
          <Card>
            <p className="text-sm font-semibold text-fg mb-1">Spending by Category</p>
            <p className="text-xs text-fg-muted mb-3">{formatMonthLabel(selectedMonth)}</p>
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="50%" height={180}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value">
                    {pieData.map((d) => (
                      <Cell key={d.name} fill={CATEGORY_META[d.name]?.color ?? "#64748b"} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatUSD(Number(v))} contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-1.5">
                {pieData.slice(0, 6).map((d) => {
                  const pct = pieTotal > 0 ? Math.round((d.value / pieTotal) * 100) : 0;
                  return (
                    <div key={d.name} className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: CATEGORY_META[d.name]?.color ?? "#64748b" }} />
                      <span className="text-[11px] text-fg flex-1 truncate">{d.name}</span>
                      <span className="text-[11px] font-medium text-fg">{formatUSD(d.value)}</span>
                      <span className="text-[10px] text-fg-muted w-8 text-right">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        )}

        {/* Monthly trend bar chart */}
        {barData.length > 0 && (
          <Card>
            <p className="text-sm font-semibold text-fg mb-1">Monthly Trend</p>
            <p className="text-xs text-fg-muted mb-3">Income vs Expenses</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} formatter={(v) => formatUSD(Number(v))} />
                <Bar dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        )}
      </div>

      {/* Transaction + Transfer list */}
      {(() => {
        // Build unified list
        type UnifiedRow = { id: string; date: string; kind: "tx" | "transfer" } & (
          | { kind: "tx"; tx: Transaction }
          | { kind: "transfer"; transfer: Transfer; isOutgoing: boolean }
        );
        const rows: UnifiedRow[] = [
          ...monthTx.map((tx): UnifiedRow => ({ id: tx.id, date: tx.date, kind: "tx", tx })),
          ...transfers.filter((tf) => tf.date.startsWith(selectedMonth)).map((tf): UnifiedRow => {
            const isOutgoing = tf.from_account_id === id;
            return { id: tf.id, date: tf.date, kind: "transfer", transfer: tf, isOutgoing };
          }),
        ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        const getAccountName = (accId: string) => allAccounts.find((a) => a.id === accId)?.name ?? "Unknown";

        return (
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-fg">Activity · {formatMonthLabel(selectedMonth)}</p>
                <p className="text-xs text-fg-muted">{rows.length} item{rows.length === 1 ? "" : "s"} in the selected month</p>
              </div>
            </div>
            {rows.length === 0 ? (
              <p className="py-8 text-center text-sm text-fg-muted">No activity yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      {["", "Transaction", "Category", "Type", "Amount", ""].map((h, i) => (
                        <th key={i} className="px-4 py-2.5 text-left text-[11px] font-medium text-fg-muted">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      if (row.kind === "tx") {
                        const t = row.tx;
                        const isIncome = t.type === "income";
                        const usd = toUSD(t.amount, t.currency);
                        return (
                          <tr key={`tx-${t.id}`} className="border-b border-border-light hover:bg-bg-secondary/50 transition-colors">
                            <td className="px-4 py-3">
                              <div className="h-8 w-8 rounded-full" style={{ background: avatarGradient(t.title) }} />
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-sm font-medium text-fg">{t.title}</p>
                              <p className="text-[11px] text-fg-muted">{formatDate(t.date)}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs text-fg-muted">{CATEGORY_META[t.category]?.icon ?? "📦"} {t.category}</span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${isIncome ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" : "bg-red-50 text-red-600 dark:bg-red-500/10"}`}>
                                {isIncome ? "↙ Income" : "↗ Expense"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className={`text-sm font-semibold ${isIncome ? "text-green" : "text-red"}`}>
                                {isIncome ? "+" : "-"}{formatCurrency(t.amount, t.currency)}
                              </span>
                              {t.currency === "INR" ? (
                                <p className="text-[9px] text-fg-muted">{formatUSD(usd)}</p>
                              ) : (
                                <p className="text-[9px] text-fg-muted">{formatINR(t.amount * rate)}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1 justify-end">
                                <button onClick={() => openEditTx(t)} className="rounded-lg p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg cursor-pointer" title="Edit transaction"><Pencil size={12} /></button>
                                <button onClick={() => setDeleteTarget(t)} className="rounded-lg p-1.5 text-fg-muted hover:bg-red-50 hover:text-red cursor-pointer dark:hover:bg-red-500/10" title="Delete transaction"><X size={12} /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      } else {
                        const tf = row.transfer;
                        const isOut = row.isOutgoing;
                        const amount = isOut ? tf.from_amount : tf.to_amount;
                        const otherAccId = isOut ? tf.to_account_id : tf.from_account_id;
                        const otherName = getAccountName(otherAccId);
                        const currency = isOut
                          ? (allAccounts.find((a) => a.id === tf.from_account_id)?.currency ?? "USD")
                          : (allAccounts.find((a) => a.id === tf.to_account_id)?.currency ?? "USD");
                        const usd = toUSD(amount, currency);
                        return (
                          <tr key={`tf-${tf.id}`} className="border-b border-border-light hover:bg-bg-secondary/50 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-500/10 text-xs">
                                ↔
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-sm font-medium text-fg">
                                {isOut ? `Transfer to ${otherName}` : `Transfer from ${otherName}`}
                              </p>
                              <p className="text-[11px] text-fg-muted">{formatDate(tf.date)}{tf.notes ? ` · ${tf.notes}` : ""}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs text-fg-muted">🔄 Transfer</span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-block rounded-full px-2 py-0.5 text-[10px] font-medium bg-blue-50 text-blue-600 dark:bg-blue-500/10">
                                {isOut ? "↗ Sent" : "↙ Received"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className={`text-sm font-semibold ${isOut ? "text-red" : "text-green"}`}>
                                {isOut ? "-" : "+"}{formatCurrency(amount, currency)}
                              </span>
                              {currency === "INR" ? (
                                <p className="text-[9px] text-fg-muted">{formatUSD(usd)}</p>
                              ) : (
                                <p className="text-[9px] text-fg-muted">{formatINR(amount * rate)}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1 justify-end">
                                <button onClick={() => openEditTransfer(tf)} className="rounded-lg p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg cursor-pointer" title="Edit transfer"><Pencil size={12} /></button>
                                <button onClick={() => setDeleteTransferTarget(tf)} className="rounded-lg p-1.5 text-fg-muted hover:bg-red-50 hover:text-red cursor-pointer dark:hover:bg-red-500/10" title="Delete transfer"><X size={12} /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      }
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        );
      })()}

      {/* Edit Transaction modal */}
      <Dialog open={!!editTarget} onOpenChange={(open) => { if(!open) setEditTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Transaction</DialogTitle>
          </DialogHeader>
        <form onSubmit={handleEditTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["income", "expense"] as TransactionType[]).map((t) => (
              <button key={t} type="button" onClick={() => setTxForm((f) => ({ ...f, type: t }))}
                className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize cursor-pointer transition-colors ${txForm.type === t ? (t === "income" ? "border-green bg-emerald-50 text-green dark:bg-emerald-500/10" : "border-red bg-red-50 text-red dark:bg-red-500/10") : "border-border text-fg-muted"}`}>
                {t}
              </button>
            ))}
          </div>
          <input className={inputClass} placeholder="Title" value={txForm.title} onChange={(e) => setTxForm((f) => ({ ...f, title: e.target.value }))} required />
          <div className="grid grid-cols-2 gap-3">
            <CurrencyInput value={txForm.amount} onChange={(v) => setTxForm((f) => ({ ...f, amount: v }))} currency={txForm.currency} onCurrencyChange={(c) => setTxForm((f) => ({ ...f, currency: c }))} required />
            <input type="date" className={inputClass} value={txForm.date} onChange={(e) => setTxForm((f) => ({ ...f, date: e.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select className={inputClass} value={txForm.category} onChange={(e) => setTxForm((f) => ({ ...f, category: e.target.value }))}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className={inputClass} value={txForm.account_id} onChange={(e) => setTxForm((f) => ({ ...f, account_id: e.target.value }))} required>
              <option value="">Select account</option>
              {allAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <input className={inputClass} placeholder="Notes (optional)" value={txForm.notes} onChange={(e) => setTxForm((f) => ({ ...f, notes: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditTarget(null)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={txSaving} className="flex-1">{txSaving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </DialogContent>
      </Dialog>

      {/* Delete Transaction modal */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if(!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Transaction</DialogTitle>
          </DialogHeader>
        <p className="text-sm text-fg-muted">Delete <strong className="text-fg">{deleteTarget?.title}</strong>?</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} className="flex-1">Cancel</Button>
          <Button variant="destructive" onClick={handleDeleteTx} className="flex-1">Delete</Button>
        </div>
      </DialogContent>
      </Dialog>

      {/* Edit Transfer modal */}
      <Dialog open={!!editTransferTarget} onOpenChange={(open) => { if(!open) setEditTransferTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Transfer</DialogTitle>
          </DialogHeader>
        {editTransferTarget && (() => {
          const fromAcc = allAccounts.find((a) => a.id === tfForm.from_account_id);
          const toAcc = allAccounts.find((a) => a.id === tfForm.to_account_id);
          const crossCurrency = !!(fromAcc && toAcc && fromAcc.currency !== toAcc.currency);
          return (
            <form onSubmit={handleEditTransfer} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-fg-muted">From</label>
                  <select className={inputClass} value={tfForm.from_account_id} onChange={(e) => {
                    const newFrom = allAccounts.find((a) => a.id === e.target.value);
                    setTfForm((f) => ({ ...f, from_account_id: e.target.value, currency: (newFrom?.currency ?? f.currency) as Currency }));
                  }}>
                    {allAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fg-muted">To</label>
                  <select className={inputClass} value={tfForm.to_account_id} onChange={(e) => setTfForm((f) => ({ ...f, to_account_id: e.target.value }))}>
                    {allAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Amount</label>
                <CurrencyInput value={tfForm.amount} onChange={(v) => setTfForm((f) => ({ ...f, amount: v }))} currency={tfForm.currency} onCurrencyChange={(c) => setTfForm((f) => ({ ...f, currency: c }))} required />
                {(() => {
                  const amt = parseFloat(tfForm.amount);
                  const exRate = parseFloat(tfForm.exchange_rate) || rate;
                  if (!amt || !exRate) return null;
                  const converted = tfForm.currency === "USD" ? amt * exRate : amt / exRate;
                  const symbol = tfForm.currency === "USD" ? "₹" : "$";
                  const locale = tfForm.currency === "USD" ? "en-IN" : "en-US";
                  return (
                    <p className="mt-1 text-[11px] text-fg-muted">
                      ≈ {symbol}{converted.toLocaleString(locale, { maximumFractionDigits: 2 })}
                    </p>
                  );
                })()}
              </div>
              {crossCurrency && (
                <div>
                  <label className="mb-1 block text-xs text-fg-muted">Exchange Rate (1 USD = ? INR)</label>
                  <input type="number" step="0.01" className={inputClass} value={tfForm.exchange_rate} onChange={(e) => setTfForm((f) => ({ ...f, exchange_rate: e.target.value }))} />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Date</label>
                <input type="date" className={inputClass} value={tfForm.date} onChange={(e) => setTfForm((f) => ({ ...f, date: e.target.value }))} required />
              </div>
              <input className={inputClass} placeholder="Notes (optional)" value={tfForm.notes} onChange={(e) => setTfForm((f) => ({ ...f, notes: e.target.value }))} />
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditTransferTarget(null)} className="flex-1">Cancel</Button>
                <Button type="submit" disabled={tfSaving} className="flex-1">{tfSaving ? "Saving..." : "Save"}</Button>
              </div>
            </form>
          );
        })()}
      </DialogContent>
      </Dialog>

      {/* Delete Transfer modal */}
      <Dialog open={!!deleteTransferTarget} onOpenChange={(open) => { if(!open) setDeleteTransferTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Transfer</DialogTitle>
          </DialogHeader>
        <p className="text-sm text-fg-muted">Delete this transfer? Account balances will be restored.</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => setDeleteTransferTarget(null)} className="flex-1">Cancel</Button>
          <Button variant="destructive" onClick={handleDeleteTransfer} className="flex-1">Delete</Button>
        </div>
      </DialogContent>
      </Dialog>
    </div>
  );
}
