"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeftIconC as ArrowLeft, PlusIcon as Plus, XIconC as X, TrendingUpIcon as TrendingUp, TrendingDownIconC as TrendingDown, DollarSignIconC as DollarSign, PercentIconC as Percent, CalendarIconC as Calendar, UserIconC as User } from "@/components/ui/Icons";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { getInvestment, getInvestmentPayments, addInvestmentPayment, deleteInvestmentPayment, updateInvestment } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD, formatDateFull } from "@/lib/utils";
import { INVESTMENT_TYPE_META } from "@/lib/types";
import type { Investment, InvestmentPayment, InvestmentType, Currency } from "@/lib/types";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, ReferenceLine,
} from "recharts";
import { format, parseISO, differenceInMonths, differenceInDays, addMonths } from "date-fns";

export default function InvestmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [investment, setInvestment] = useState<Investment | null>(null);
  const [payments, setPayments] = useState<InvestmentPayment[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);
  const [addPaymentOpen, setAddPaymentOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: "", currency: "USD" as Currency, date: new Date().toISOString().split("T")[0], notes: "" });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InvestmentPayment | null>(null);
  const [editRateOpen, setEditRateOpen] = useState(false);
  const [newRate, setNewRate] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([getInvestment(id), getInvestmentPayments(id), getUsdToInrRate()])
      .then(([inv, pays, r]) => {
        if (!inv) { router.push("/finance/overview"); return; }
        setInvestment(inv);
        setPayments(pays);
        setRate(r);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  function formatINR(amount: number) {
    return "₹" + (amount * rate).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  }

  async function handleAddPayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const amt = parseFloat(payForm.amount);
      // Store in USD
      const usdAmt = payForm.currency === "INR" ? Math.round((amt / rate) * 100) / 100 : amt;
      await addInvestmentPayment({
        investment_id: id,
        amount: usdAmt,
        date: payForm.date,
        notes: payForm.notes || undefined,
      });
      setAddPaymentOpen(false);
      setPayForm({ amount: "", currency: "USD" as Currency, date: new Date().toISOString().split("T")[0], notes: "" });
      load();
    } finally { setSaving(false); }
  }

  async function handleDeletePayment() {
    if (!deleteTarget) return;
    await deleteInvestmentPayment(deleteTarget.id);
    setDeleteTarget(null);
    load();
  }

  async function handleUpdateRate(e: React.FormEvent) {
    e.preventDefault();
    if (!investment) return;
    setSaving(true);
    try {
      await updateInvestment(investment.id, { interest_rate: parseFloat(newRate) });
      setEditRateOpen(false);
      load();
    } finally { setSaving(false); }
  }

  const inputClass = "w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>;
  if (!investment) return null;

  const isLoan = investment.type === "loan";
  const principal = investment.amount_invested;
  const interestRate = investment.interest_rate ?? 0;
  const loanDate = parseISO(investment.date);
  const monthsElapsed = differenceInMonths(new Date(), loanDate);
  const daysElapsed = differenceInDays(new Date(), loanDate);

  // Simple interest calculation
  const interestEarned = principal * (interestRate / 100) * (daysElapsed / 365);
  const totalOwed = principal + interestEarned;
  const totalRepaid = payments.reduce((s, p) => s + p.amount, 0);
  const outstanding = totalOwed - totalRepaid;
  const repaymentPct = totalOwed > 0 ? Math.min(100, Math.round((totalRepaid / totalOwed) * 100)) : 0;

  // For non-loan investments
  const gain = investment.current_value - investment.amount_invested;
  const returnPct = investment.amount_invested > 0 ? ((gain / investment.amount_invested) * 100).toFixed(1) : "0";
  const isUp = gain >= 0;

  // Build chart data — projected vs actual cumulative repayments (for loans)
  function buildLoanChartData() {
    const totalMonths = Math.max(monthsElapsed + 6, 12);
    const monthlyInterest = principal * (interestRate / 100) / 12;
    const data: { month: string; projected: number; actual: number }[] = [];

    // Sort payments by date ascending
    const sortedPayments = [...payments].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    for (let i = 0; i <= totalMonths; i++) {
      const monthDate = addMonths(loanDate, i);
      const monthStr = format(monthDate, "MMM yy");
      const projectedInterest = principal * (interestRate / 100) * (i / 12);
      const projected = principal + projectedInterest;

      // Sum payments up to this month
      const actualPaid = sortedPayments
        .filter((p) => new Date(p.date) <= monthDate)
        .reduce((s, p) => s + p.amount, 0);

      data.push({ month: monthStr, projected, actual: actualPaid });
    }
    return data;
  }

  // Build chart data for non-loan investments (invested vs current)
  function buildInvestmentChartData() {
    if (!investment) return [];
    return [
      { name: "Invested", value: investment.amount_invested, fill: "#3b82f6" },
      { name: "Current", value: investment.current_value, fill: isUp ? "#22c55e" : "#ef4444" },
      { name: "Gain/Loss", value: Math.abs(gain), fill: isUp ? "#22c55e40" : "#ef444440" },
    ];
  }

  const loanChartData = isLoan ? buildLoanChartData() : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/finance/overview")} className="rounded-lg p-2 text-fg-muted hover:bg-black/5 hover:text-fg cursor-pointer transition-colors" title="Back to investments">
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-fg">{investment.name}</h1>
              <Badge style={{ backgroundColor: (INVESTMENT_TYPE_META[investment.type]?.color ?? "#64748b") + "15", color: INVESTMENT_TYPE_META[investment.type]?.color ?? "#64748b" }}>
                {INVESTMENT_TYPE_META[investment.type]?.label ?? investment.type}
              </Badge>
            </div>
            <p className="text-xs text-fg-muted">
              {isLoan && investment.borrower ? `Loan to ${investment.borrower} · ` : ""}
              Since {formatDateFull(investment.date)}
              {investment.symbol ? ` · ${investment.symbol}` : ""}
            </p>
          </div>
        </div>
        {isLoan && (
          <Button size="sm" onClick={() => { setPayForm({ amount: "", currency: "USD", date: new Date().toISOString().split("T")[0], notes: "" }); setAddPaymentOpen(true); }}>
            <Plus size={14} /> Log Payment
          </Button>
        )}
      </div>

      {/* Stats */}
      {isLoan ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <DollarSign size={12} className="text-accent-foreground" />
              <p className="text-[10px] text-fg-muted">Principal</p>
            </div>
            <p className="text-xl font-bold text-fg">{formatUSD(principal)}</p>
            <p className="text-[10px] text-fg-muted">{formatINR(principal)}</p>
          </Card>
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <Percent size={12} className="text-green" />
              <p className="text-[10px] text-fg-muted">Interest Earned</p>
            </div>
            <p className="text-xl font-bold text-green">+{formatUSD(interestEarned)}</p>
            <div className="flex items-center gap-1">
              <p className="text-[10px] text-fg-muted">{interestRate}% p.a.</p>
              <button onClick={() => { setNewRate(String(interestRate)); setEditRateOpen(true); }} className="text-[10px] text-accent-foreground hover:underline cursor-pointer">edit</button>
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingDown size={12} className="text-accent-foreground" />
              <p className="text-[10px] text-fg-muted">Total Repaid</p>
            </div>
            <p className="text-xl font-bold text-fg">{formatUSD(totalRepaid)}</p>
            <p className="text-[10px] text-fg-muted">{repaymentPct}% of total owed</p>
          </Card>
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp size={12} className={outstanding > 0 ? "text-red" : "text-green"} />
              <p className="text-[10px] text-fg-muted">Outstanding</p>
            </div>
            <p className={`text-xl font-bold ${outstanding > 0 ? "text-red" : "text-green"}`}>
              {outstanding <= 0 ? "Fully Paid ✓" : formatUSD(outstanding)}
            </p>
            <p className="text-[10px] text-fg-muted">Total owed: {formatUSD(totalOwed)}</p>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <DollarSign size={12} className="text-accent-foreground" />
              <p className="text-[10px] text-fg-muted">Amount Invested</p>
            </div>
            <p className="text-xl font-bold text-fg">{formatUSD(investment.amount_invested)}</p>
            {investment.quantity && <p className="text-[10px] text-fg-muted">{investment.quantity} units @ {formatUSD(investment.buy_price)}</p>}
          </Card>
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <TrendingUp size={12} className="text-accent-foreground" />
              <p className="text-[10px] text-fg-muted">Current Value</p>
            </div>
            <p className="text-xl font-bold text-fg">{formatUSD(investment.current_value)}</p>
            {investment.quantity && <p className="text-[10px] text-fg-muted">{investment.quantity} units @ {formatUSD(investment.current_price)}</p>}
          </Card>
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              {isUp ? <TrendingUp size={12} className="text-green" /> : <TrendingDown size={12} className="text-red" />}
              <p className="text-[10px] text-fg-muted">Gain / Loss</p>
            </div>
            <p className={`text-xl font-bold ${isUp ? "text-green" : "text-red"}`}>
              {isUp ? "+" : ""}{formatUSD(gain)}
            </p>
            <p className="text-[10px] text-fg-muted">{isUp ? "+" : ""}{returnPct}% return</p>
          </Card>
          <Card>
            <div className="flex items-center gap-1.5 mb-1">
              <Calendar size={12} className="text-accent-foreground" />
              <p className="text-[10px] text-fg-muted">Held For</p>
            </div>
            <p className="text-xl font-bold text-fg">{monthsElapsed} months</p>
            <p className="text-[10px] text-fg-muted">Since {formatDateFull(investment.date)}</p>
          </Card>
        </div>
      )}

      {/* Repayment progress bar (loans only) */}
      {isLoan && (
        <Card>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-fg">Repayment Progress</p>
            <p className="text-xs text-fg-muted">{repaymentPct}%</p>
          </div>
          <div className="h-4 w-full rounded-full bg-bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${repaymentPct}%`,
                background: repaymentPct >= 100 ? "var(--green)" : "linear-gradient(90deg, var(--accent), #818cf8)",
              }}
            />
          </div>
          <div className="flex justify-between mt-1.5">
            <p className="text-[10px] text-fg-muted">Repaid: {formatUSD(totalRepaid)}</p>
            <p className="text-[10px] text-fg-muted">Total owed: {formatUSD(totalOwed)}</p>
          </div>
        </Card>
      )}

      {/* Charts */}
      {isLoan && loanChartData.length > 0 && (
        <Card>
          <p className="text-sm font-semibold text-fg mb-1">Repayment vs Projected</p>
          <p className="text-xs text-fg-muted mb-4">Cumulative payments vs total owed over time</p>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={loanChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} formatter={(v: any) => formatUSD(Number(v))} />
              <Area type="monotone" dataKey="projected" stroke="#ef4444" fill="#ef444415" strokeWidth={2} name="Total Owed" dot={false} />
              <Area type="stepAfter" dataKey="actual" stroke="#22c55e" fill="#22c55e15" strokeWidth={2} name="Repaid" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Non-loan: simple invested vs current bar */}
      {!isLoan && (
        <Card>
          <p className="text-sm font-semibold text-fg mb-1">Investment Performance</p>
          <p className="text-xs text-fg-muted mb-4">Invested vs Current Value</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={buildInvestmentChartData()} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} width={80} />
              <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }} formatter={(v: any) => formatUSD(Number(v))} />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {buildInvestmentChartData().map((d, i) => (
                  <Cell key={i} fill={d.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Monthly interest breakdown (loans) */}
      {isLoan && interestRate > 0 && (
        <Card>
          <p className="text-sm font-semibold text-fg mb-1">Interest Breakdown</p>
          <p className="text-xs text-fg-muted mb-3">Simple interest at {interestRate}% p.a.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg bg-bg-secondary px-3 py-2">
              <p className="text-[10px] text-fg-muted">Monthly</p>
              <p className="text-sm font-semibold text-fg">{formatUSD(principal * (interestRate / 100) / 12)}</p>
            </div>
            <div className="rounded-lg bg-bg-secondary px-3 py-2">
              <p className="text-[10px] text-fg-muted">Quarterly</p>
              <p className="text-sm font-semibold text-fg">{formatUSD(principal * (interestRate / 100) / 4)}</p>
            </div>
            <div className="rounded-lg bg-bg-secondary px-3 py-2">
              <p className="text-[10px] text-fg-muted">Yearly</p>
              <p className="text-sm font-semibold text-fg">{formatUSD(principal * (interestRate / 100))}</p>
            </div>
            <div className="rounded-lg bg-bg-secondary px-3 py-2">
              <p className="text-[10px] text-fg-muted">Accrued ({monthsElapsed}m)</p>
              <p className="text-sm font-semibold text-green">+{formatUSD(interestEarned)}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Payment log (loans) */}
      {isLoan && (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-fg">Payment Log</p>
              <p className="text-xs text-fg-muted">{payments.length} payment{payments.length !== 1 ? "s" : ""} recorded</p>
            </div>
            <Button size="sm" onClick={() => { setPayForm({ amount: "", currency: "USD", date: new Date().toISOString().split("T")[0], notes: "" }); setAddPaymentOpen(true); }}>
              <Plus size={14} /> Add Payment
            </Button>
          </div>
          {payments.length === 0 ? (
            <p className="py-8 text-center text-sm text-fg-muted">No payments recorded yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    {["Date", "Amount", "Notes", ""].map((h, i) => (
                      <th key={i} className="px-4 py-2.5 text-left text-[11px] font-medium text-fg-muted">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((pay) => (
                    <tr key={pay.id} className="border-b border-border-light hover:bg-bg-secondary/50 transition-colors">
                      <td className="px-4 py-3 text-sm text-fg">{formatDateFull(pay.date)}</td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-semibold text-green">+{formatUSD(pay.amount)}</span>
                        <p className="text-[9px] text-fg-muted">{formatINR(pay.amount)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">{pay.notes ?? "—"}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => setDeleteTarget(pay)} className="rounded-lg p-1.5 text-fg-muted hover:bg-red-50 hover:text-red cursor-pointer dark:hover:bg-red-500/10" title="Delete payment">
                          <X size={12} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Investment details card (non-loan) */}
      {!isLoan && (
        <Card>
          <p className="text-sm font-semibold text-fg mb-3">Details</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {investment.type === "stocks" && investment.quantity && (
              <>
                <div className="rounded-lg bg-bg-secondary px-3 py-2">
                  <p className="text-[10px] text-fg-muted">Quantity</p>
                  <p className="text-sm font-semibold text-fg">{investment.quantity}</p>
                </div>
                <div className="rounded-lg bg-bg-secondary px-3 py-2">
                  <p className="text-[10px] text-fg-muted">Buy Price</p>
                  <p className="text-sm font-semibold text-fg">{formatUSD(investment.buy_price)}</p>
                </div>
                <div className="rounded-lg bg-bg-secondary px-3 py-2">
                  <p className="text-[10px] text-fg-muted">Current Price</p>
                  <p className="text-sm font-semibold text-fg">{formatUSD(investment.current_price)}</p>
                </div>
              </>
            )}
            {investment.type === "fixed_deposit" && (
              <>
                <div className="rounded-lg bg-bg-secondary px-3 py-2">
                  <p className="text-[10px] text-fg-muted">Interest Rate</p>
                  <p className="text-sm font-semibold text-fg">{investment.interest_rate ?? 0}%</p>
                </div>
                {investment.maturity_date && (
                  <div className="rounded-lg bg-bg-secondary px-3 py-2">
                    <p className="text-[10px] text-fg-muted">Maturity</p>
                    <p className="text-sm font-semibold text-fg">{formatDateFull(investment.maturity_date)}</p>
                  </div>
                )}
              </>
            )}
            {investment.type === "gold" && investment.weight_grams && (
              <div className="rounded-lg bg-bg-secondary px-3 py-2">
                <p className="text-[10px] text-fg-muted">Weight</p>
                <p className="text-sm font-semibold text-fg">{investment.weight_grams}g</p>
              </div>
            )}
            {investment.notes && (
              <div className="rounded-lg bg-bg-secondary px-3 py-2 col-span-2 sm:col-span-3">
                <p className="text-[10px] text-fg-muted">Notes</p>
                <p className="text-sm text-fg">{investment.notes}</p>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Add Payment Modal */}
      <Dialog open={addPaymentOpen} onOpenChange={setAddPaymentOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Payment</DialogTitle>
          </DialogHeader>
        <form onSubmit={handleAddPayment} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Amount received</label>
            <CurrencyInput value={payForm.amount} onChange={(v) => setPayForm((f) => ({ ...f, amount: v }))} currency={payForm.currency} onCurrencyChange={(c) => setPayForm((f) => ({ ...f, currency: c }))} required />
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Date</label>
            <input type="date" className={inputClass} value={payForm.date} onChange={(e) => setPayForm((f) => ({ ...f, date: e.target.value }))} required />
          </div>
          <input className={inputClass} placeholder="Notes (optional)" value={payForm.notes} onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setAddPaymentOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : "Log Payment"}</Button>
          </div>
        </form>
      </DialogContent>
      </Dialog>

      {/* Delete Payment Modal */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if(!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Payment</DialogTitle>
          </DialogHeader>
        <p className="text-sm text-fg-muted">Delete this payment of <strong className="text-fg">{deleteTarget ? formatUSD(deleteTarget.amount) : ""}</strong>?</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} className="flex-1">Cancel</Button>
          <Button variant="destructive" onClick={handleDeletePayment} className="flex-1">Delete</Button>
        </div>
      </DialogContent>
      </Dialog>

      {/* Edit Interest Rate Modal */}
      <Dialog open={editRateOpen} onOpenChange={setEditRateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Interest Rate</DialogTitle>
          </DialogHeader>
        <form onSubmit={handleUpdateRate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Annual Interest Rate (%)</label>
            <input type="number" step="0.1" className={inputClass} value={newRate} onChange={(e) => setNewRate(e.target.value)} required />
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditRateOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : "Update"}</Button>
          </div>
        </form>
      </DialogContent>
      </Dialog>
    </div>
  );
}
