"use client";

import { useEffect, useState, useRef } from "react";
import { PlusIcon as Plus, PencilIconC as Pencil, TrashIconC as Trash2, PauseIconC as Pause, PlayIconC as Play, UploadIconC as Upload, XIconC as X, CreditCardIconC as CreditCard, ChevronLeftIconC as ChevronLeft, ChevronRightIconC as ChevronRight } from "@/components/ui/Icons";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { getSubscriptions, addSubscription, updateSubscription, deleteSubscription, uploadIcon, addTransactionWithBalance, getAccounts } from "@/lib/supabase";
import type { Account } from "@/lib/types";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD } from "@/lib/utils";
import { CATEGORY_META, CATEGORIES } from "@/lib/types";
import type { Subscription, SubscriptionFrequency, Currency } from "@/lib/types";
import { RefreshCwIcon as RefreshCw, DollarSignIconC as DollarSign, CalendarClockIconC as CalendarClock, WalletIconC as Wallet } from "@/components/ui/Icons";
import Image from "next/image";

const SUB_EMOJIS = ["🎬", "🎵", "🎮", "📦", "☁️", "🔵", "🤖", "🧠", "📺", "🎶", "🍕", "💪", "🏥", "🚗", "🛡️", "🌐", "🔒", "💳", "📱", "🎨", "📝", "⭐", "🎥", "🔔", "💡", "🏠", "✈️", "🎁", "🧾", "💻"];
function randomEmoji() { return SUB_EMOJIS[Math.floor(Math.random() * SUB_EMOJIS.length)]; }

export default function SubscriptionsPage() {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Subscription | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subscription | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [payTarget, setPayTarget] = useState<Subscription | null>(null);
  const [payAccountId, setPayAccountId] = useState("");
  const [paying, setPaying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [calDate, setCalDate] = useState(new Date());

  const [form, setForm] = useState({
    name: "", amount: "", currency: "INR" as Currency, frequency: "monthly" as SubscriptionFrequency,
    billing_day: "1", start_date: new Date().toISOString().split("T")[0],
    category: "Entertainment", icon: randomEmoji(), icon_url: "", color: "#8b5cf6", notes: "",
    account_id: "",
  });

  const load = () => {
    setLoading(true);
    Promise.all([getSubscriptions(), getUsdToInrRate(), getAccounts()])
      .then(([s, r, a]) => { setSubs(s); setRate(r); setAccounts(a); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toUSD = (amount: number, currency: string) => currency === "INR" ? amount / rate : amount;

  const activeSubs = subs.filter((s) => s.active);
  const monthlyTotal = activeSubs.reduce((sum, s) => {
    const usd = toUSD(s.amount, s.currency);
    if (s.frequency === "yearly") return sum + usd / 12;
    if (s.frequency === "quarterly") return sum + usd / 3;
    return sum + usd;
  }, 0);
  const yearlyTotal = monthlyTotal * 12;

  function calcTotalPaid(sub: Subscription): number {
    const start = new Date(sub.start_date);
    const now = new Date();
    if (start > now) return 0;
    const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (sub.frequency === "monthly") {
      const payments = Math.max(0, months + (now.getDate() >= sub.billing_day ? 1 : 0));
      return payments * sub.amount;
    } else if (sub.frequency === "quarterly") {
      const quarters = Math.floor(months / 3) + (months % 3 === 0 && now.getDate() >= sub.billing_day ? 1 : 0);
      return Math.max(0, quarters) * sub.amount;
    } else {
      const years = Math.floor(months / 12) + (months % 12 >= 0 ? 1 : 0);
      return Math.max(1, years) * sub.amount;
    }
  }

  function getNextBillingDate(sub: Subscription): string {
    const now = new Date();
    if (sub.frequency === "monthly") {
      const thisMonth = new Date(now.getFullYear(), now.getMonth(), sub.billing_day);
      if (thisMonth > now) return thisMonth.toISOString().split("T")[0];
      return new Date(now.getFullYear(), now.getMonth() + 1, sub.billing_day).toISOString().split("T")[0];
    } else if (sub.frequency === "quarterly") {
      const start = new Date(sub.start_date);
      let next = new Date(start);
      while (next <= now) { next.setMonth(next.getMonth() + 3); }
      return next.toISOString().split("T")[0];
    } else {
      const start = new Date(sub.start_date);
      let next = new Date(start);
      while (next <= now) { next.setFullYear(next.getFullYear() + 1); }
      return next.toISOString().split("T")[0];
    }
  }

  function daysUntil(dateStr: string): number {
    const diff = new Date(dateStr).getTime() - new Date().getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  function resetForm(sub?: Subscription) {
    if (sub) {
      setForm({
        name: sub.name, amount: String(sub.amount), currency: sub.currency,
        frequency: sub.frequency, billing_day: String(sub.billing_day),
        start_date: sub.start_date, category: sub.category,
        icon: sub.icon, icon_url: sub.icon_url ?? "", color: sub.color, notes: sub.notes ?? "",
        account_id: "",
      });
    } else {
      setForm({ name: "", amount: "", currency: "INR", frequency: "monthly", billing_day: "1", start_date: new Date().toISOString().split("T")[0], category: "Entertainment", icon: randomEmoji(), icon_url: "", color: "#8b5cf6", notes: "", account_id: "" });
    }
  }

  async function handleIconUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadIcon(file);
      setForm((f) => ({ ...f, icon_url: url, icon: "" }));
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = {
        name: form.name, amount: parseFloat(form.amount), currency: form.currency,
        frequency: form.frequency, billing_day: parseInt(form.billing_day),
        start_date: form.start_date, category: form.category,
        icon: form.icon || "🔄", icon_url: form.icon_url || undefined, color: form.color,
        active: true, notes: form.notes || undefined,
      };
      if (editTarget) { await updateSubscription(editTarget.id, data); setEditTarget(null); }
      else {
        await addSubscription(data);
        // Optionally record the first payment against the chosen account
        if (form.account_id) {
          await addTransactionWithBalance({
            title: data.name,
            amount: data.amount,
            currency: data.currency,
            type: "expense",
            category: data.category,
            account_id: form.account_id,
            date: data.start_date,
            notes: `Subscription payment — ${data.frequency}`,
          }, rate);
        }
        setAddOpen(false);
      }
      resetForm();
      load();
    } finally { setSaving(false); }
  }

  async function handleToggleActive(sub: Subscription) {
    await updateSubscription(sub.id, { active: !sub.active });
    load();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteSubscription(deleteTarget.id);
    setDeleteTarget(null);
    load();
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget || !payAccountId) return;
    setPaying(true);
    try {
      await addTransactionWithBalance({
        title: payTarget.name,
        amount: payTarget.amount,
        currency: payTarget.currency,
        type: "expense",
        category: payTarget.category,
        account_id: payAccountId,
        date: new Date().toISOString().split("T")[0],
        notes: `Subscription payment — ${payTarget.frequency}`,
      }, rate);
      setPayTarget(null);
      setPayAccountId("");
      window.dispatchEvent(new Event("transaction-added"));
    } finally { setPaying(false); }
  }

  const inputClass = "w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  const upcomingSubs = [...activeSubs]
    .map((s) => ({ ...s, nextDate: getNextBillingDate(s), daysLeft: daysUntil(getNextBillingDate(s)) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  function SubIcon({ sub, size = 24 }: { sub: { icon: string; icon_url?: string; color: string }; size?: number }) {
    if (sub.icon_url) {
      return (
        <div className="overflow-hidden rounded-xl" style={{ width: size + 16, height: size + 16 }}>
          <Image src={sub.icon_url} alt="" width={size + 16} height={size + 16} className="object-cover" />
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center rounded-xl" style={{ width: size + 16, height: size + 16, backgroundColor: sub.color + "15", fontSize: size * 0.8 }}>
        {sub.icon}
      </div>
    );
  }

  if (loading) return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Monthly Cost" value={formatUSD(monthlyTotal)} sub={`${activeSubs.length} active`} icon={RefreshCw} iconBg="bg-purple-50 dark:bg-purple-500/10" iconColor="text-purple-500" />
        <StatCard label="Yearly Cost" value={formatUSD(yearlyTotal)} sub="Projected" icon={CalendarClock} iconBg="bg-blue-50 dark:bg-blue-500/10" iconColor="text-blue-500" />
        <StatCard label="Total Subscriptions" value={String(subs.length)} sub={`${subs.filter((s) => !s.active).length} paused`} icon={Wallet} />
        <StatCard label="Total Paid" value={formatUSD(subs.reduce((s, sub) => s + toUSD(calcTotalPaid(sub), sub.currency), 0))} sub="Since start dates" icon={DollarSign} iconBg="bg-emerald-50 dark:bg-emerald-500/10" iconColor="text-emerald-500" />
      </div>

      {/* All subscriptions grid */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-fg">All Subscriptions</p>
            <p className="text-xs text-fg-muted">{subs.length} total</p>
          </div>
          <Button size="sm" onClick={() => { resetForm(); setAddOpen(true); }} title="Add a new subscription">
            <Plus size={14} /> Add Subscription
          </Button>
        </div>
        {subs.length === 0 ? (
          <Card>
            <p className="py-12 text-center text-sm text-fg-muted">No subscriptions yet. Add your first one!</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subs.map((sub) => {
              const totalPaid = calcTotalPaid(sub);
              const nextDate = getNextBillingDate(sub);
              const days = daysUntil(nextDate);
              return (
                <Card key={sub.id} className={`relative overflow-hidden group hover:border-accent/30 transition-all duration-300 ${!sub.active ? "opacity-60" : ""}`}>
                  {/* Gradient accent bar */}
                  <div className="absolute top-0 left-0 right-0 h-1 rounded-t-xl" style={{ background: `linear-gradient(90deg, ${sub.color}, ${sub.color}80)` }} />

                  <div className="pt-2">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <SubIcon sub={sub} size={28} />
                        <div>
                          <p className="text-sm font-semibold text-fg">{sub.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge className="text-[9px]" style={{ backgroundColor: sub.color + "15", color: sub.color }}>
                              {sub.frequency === "monthly" ? "Monthly" : sub.frequency === "quarterly" ? "Quarterly" : "Yearly"}
                            </Badge>
                            {!sub.active && <Badge className="bg-bg-secondary text-fg-muted text-[9px]">Paused</Badge>}
                          </div>
                        </div>
                      </div>
                      <button onClick={() => { resetForm(sub); setEditTarget(sub); }} className="rounded-lg p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity" title="Edit subscription">
                        <Pencil size={13} />
                      </button>
                    </div>

                    {/* Amount + Due */}
                    <div className="flex items-end justify-between mb-4">
                      <div>
                        <p className="text-[10px] text-fg-muted mb-0.5">Amount</p>
                        <p className="text-2xl font-bold text-fg">{formatUSD(toUSD(sub.amount, sub.currency))}</p>
                        <p className="text-[10px] text-fg-muted">per {sub.frequency === "monthly" ? "month" : sub.frequency === "quarterly" ? "quarter" : "year"}</p>
                      </div>
                      {sub.active && (
                        <div className="text-right">
                          <div className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${days <= 3 ? "bg-red-50 text-red dark:bg-red-500/10" : days <= 7 ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10" : "bg-bg-secondary text-fg-muted"}`}>
                            {days === 0 ? "Due today" : days === 1 ? "Tomorrow" : `${days}d`}
                          </div>
                          <p className="text-[9px] text-fg-muted mt-0.5">
                            {new Date(nextDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Stats footer */}
                    <div className="flex items-center gap-3 rounded-lg bg-bg-secondary/80 px-3 py-2.5">
                      <div className="flex-1">
                        <p className="text-[9px] text-fg-muted">Total paid</p>
                        <p className="text-xs font-semibold text-fg">{formatUSD(toUSD(totalPaid, sub.currency))}</p>
                      </div>
                      <div className="h-6 w-px bg-border-light" />
                      <div className="flex-1 text-right">
                        <p className="text-[9px] text-fg-muted">Since</p>
                        <p className="text-xs font-medium text-fg-muted">{new Date(sub.start_date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</p>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming Payments + Calendar */}
      {activeSubs.length > 0 && (() => {
        const now = new Date();
        const calYear = calDate.getFullYear();
        const calMonth = calDate.getMonth();
        const firstDay = new Date(calYear, calMonth, 1).getDay();
        const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
        const isCurrentMonth = calYear === now.getFullYear() && calMonth === now.getMonth();
        const today = isCurrentMonth ? now.getDate() : -1;

        // Compute all payment dates for each active sub in this calendar month
        function getPaymentDaysInMonth(sub: Subscription, year: number, month: number): { day: number; isPast: boolean }[] {
          const start = new Date(sub.start_date);
          const results: { day: number; isPast: boolean }[] = [];
          if (sub.frequency === "monthly") {
            const billingDay = Math.min(sub.billing_day, new Date(year, month + 1, 0).getDate());
            const payDate = new Date(year, month, billingDay);
            if (payDate >= start) results.push({ day: billingDay, isPast: payDate < now });
          } else if (sub.frequency === "quarterly") {
            let d = new Date(start);
            while (d.getFullYear() < year || (d.getFullYear() === year && d.getMonth() <= month)) {
              if (d.getFullYear() === year && d.getMonth() === month) {
                results.push({ day: d.getDate(), isPast: d < now });
              }
              d = new Date(d);
              d.setMonth(d.getMonth() + 3);
            }
          } else {
            let d = new Date(start);
            while (d.getFullYear() < year || (d.getFullYear() === year && d.getMonth() <= month)) {
              if (d.getFullYear() === year && d.getMonth() === month) {
                results.push({ day: d.getDate(), isPast: d < now });
              }
              d = new Date(d);
              d.setFullYear(d.getFullYear() + 1);
            }
          }
          return results;
        }

        // Build day → subs map for calendar
        const dayMap: Record<number, { sub: Subscription; isPast: boolean }[]> = {};
        activeSubs.forEach((sub) => {
          getPaymentDaysInMonth(sub, calYear, calMonth).forEach(({ day, isPast }) => {
            if (!dayMap[day]) dayMap[day] = [];
            dayMap[day].push({ sub, isPast });
          });
        });

        const cells: React.ReactNode[] = [];
        for (let i = 0; i < firstDay; i++) {
          cells.push(<div key={`e-${i}`} className="h-20 rounded-lg border border-border-light bg-bg-secondary/30" />);
        }
        for (let d = 1; d <= daysInMonth; d++) {
          const isToday = d === today;
          const daySubs = dayMap[d] ?? [];
          const hasPast = daySubs.some((ds) => ds.isPast);
          const hasFuture = daySubs.some((ds) => !ds.isPast);
          cells.push(
            <div key={d} className={`h-20 rounded-lg border p-1 transition-colors ${isToday ? "border-accent bg-accent/5" : daySubs.length > 0 ? "border-border" : "border-border-light hover:bg-bg-secondary/50"}`}>
              <div className="flex items-center gap-1">
                <p className={`text-[11px] font-medium ${isToday ? "text-accent-foreground" : "text-fg-muted"}`}>{d}</p>
                {hasPast && <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Paid" />}
                {hasFuture && <div className="h-1.5 w-1.5 rounded-full bg-yellow-500" title="Upcoming" />}
              </div>
              <div className="space-y-0.5 overflow-hidden mt-0.5">
                {daySubs.slice(0, 2).map((ds) => (
                  <div key={ds.sub.id} className={`flex items-center gap-1 rounded px-1 py-0.5 ${ds.isPast ? "opacity-60" : ""}`} style={{ backgroundColor: ds.sub.color + "15" }}>
                    {ds.sub.icon_url ? (
                      <Image src={ds.sub.icon_url} alt="" width={10} height={10} className="rounded-sm object-cover shrink-0" />
                    ) : (
                      <span className="text-[8px] shrink-0">{ds.sub.icon}</span>
                    )}
                    <span className="text-[8px] font-medium text-fg truncate">{ds.sub.name}</span>
                  </div>
                ))}
                {daySubs.length > 2 && <p className="text-[8px] text-fg-muted pl-1">+{daySubs.length - 2}</p>}
              </div>
            </div>
          );
        }

        return (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Left: Upcoming Payments list */}
            <Card className="lg:col-span-1">
              <p className="text-sm font-semibold text-fg mb-1">Upcoming Payments</p>
              <p className="text-xs text-fg-muted mb-4">Next billing dates</p>
              <div className="space-y-2">
                {upcomingSubs.map((s) => (
                  <div key={s.id} className="flex items-center gap-3 rounded-lg border border-border-light px-3 py-2.5 hover:bg-bg-secondary/50 transition-colors">
                    <SubIcon sub={s} size={20} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-fg truncate">{s.name}</p>
                      <p className="text-[10px] text-fg-muted">{formatUSD(toUSD(s.amount, s.currency))}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-semibold ${s.daysLeft <= 3 ? "text-red" : s.daysLeft <= 7 ? "text-yellow-500" : "text-fg"}`}>
                        {s.daysLeft === 0 ? "Today" : s.daysLeft === 1 ? "Tomorrow" : `${s.daysLeft}d`}
                      </p>
                      <p className="text-[10px] text-fg-muted">{new Date(s.nextDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</p>
                    </div>
                  </div>
                ))}
                {upcomingSubs.length === 0 && <p className="text-xs text-fg-muted text-center py-4">No upcoming payments</p>}
              </div>
            </Card>

            {/* Right: Calendar */}
            <Card className="lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-fg">Payment Calendar</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="flex items-center gap-1 text-[10px] text-fg-muted"><span className="inline-block h-2 w-2 rounded-full bg-emerald-500" /> Paid</span>
                    <span className="flex items-center gap-1 text-[10px] text-fg-muted"><span className="inline-block h-2 w-2 rounded-full bg-yellow-500" /> Upcoming</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setCalDate(new Date(calYear, calMonth - 1, 1))} className="rounded-lg p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg cursor-pointer" title="Previous month"><ChevronLeft size={16} /></button>
                  <p className="text-sm font-medium text-fg min-w-[120px] text-center">{calDate.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
                  <button onClick={() => setCalDate(new Date(calYear, calMonth + 1, 1))} className="rounded-lg p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg cursor-pointer" title="Next month"><ChevronRight size={16} /></button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1 mb-1">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <p key={d} className="text-center text-[10px] font-medium text-fg-muted py-1">{d}</p>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells}
              </div>
            </Card>
          </div>
        );
      })()}

      {/* Add/Edit modal */}
      <Dialog open={addOpen || !!editTarget} onOpenChange={(open) => { if(!open) { setAddOpen(false); setEditTarget(null); setDeleteTarget(null); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editTarget ? "Edit Subscription" : "Add Subscription"}</DialogTitle>
          </DialogHeader>
        {/* Delete confirmation inline */}
        {deleteTarget ? (
          <div className="space-y-4">
            <p className="text-sm text-fg-muted">Are you sure you want to delete <strong className="text-fg">{deleteTarget.name}</strong>? This cannot be undone.</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)} className="flex-1">Cancel</Button>
              <Button variant="destructive" onClick={handleDelete} className="flex-1">Delete</Button>
            </div>
          </div>
        ) : payTarget ? (
          /* Record payment inline */
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="flex items-center gap-3 rounded-lg bg-bg-secondary px-4 py-3">
              <SubIcon sub={payTarget} size={24} />
              <div>
                <p className="text-sm font-semibold text-fg">{payTarget.name}</p>
                <p className="text-xs text-fg-muted">{formatUSD(toUSD(payTarget.amount, payTarget.currency))} · {payTarget.frequency}</p>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Pay from account</label>
              <select className={inputClass} value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)} required>
                <option value="">Select account</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <p className="text-[11px] text-fg-muted">This will create an expense transaction and deduct from the selected account.</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setPayTarget(null)} className="flex-1">Back</Button>
              <Button type="submit" disabled={paying} className="flex-1">{paying ? "Recording..." : "Record Payment"}</Button>
            </div>
          </form>
        ) : (
          /* Main form */
          <form onSubmit={handleSubmit} className="space-y-3">
            <input className={inputClass} placeholder="Subscription name (e.g. Netflix, Health Insurance)" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            <div className="grid grid-cols-2 gap-3">
              <CurrencyInput value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} placeholder="Amount" required />
              <select className={inputClass} value={form.frequency} onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value as SubscriptionFrequency }))}>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Billing Day</label>
                <input type="number" min="1" max="31" className={inputClass} value={form.billing_day} onChange={(e) => setForm((f) => ({ ...f, billing_day: e.target.value }))} required />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Start Date</label>
                <input type="date" className={inputClass} value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} required />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Category</label>
              <select className={inputClass} value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Icon */}
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Icon</label>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border overflow-hidden" style={{ backgroundColor: !form.icon_url ? form.color + "15" : undefined }}>
                  {form.icon_url ? (
                    <Image src={form.icon_url} alt="" width={48} height={48} className="object-cover" />
                  ) : (
                    <span className="text-xl">{form.icon}</span>
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleIconUpload} />
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} title="Upload a custom icon image" className="flex items-center gap-1.5 rounded-lg border border-border bg-bg-secondary px-3 py-1.5 text-xs font-medium text-fg hover:bg-card-hover transition-colors cursor-pointer disabled:opacity-50">
                      <Upload size={12} />
                      {uploading ? "Uploading..." : "Upload Icon"}
                    </button>
                    {form.icon_url && (
                      <button type="button" onClick={() => setForm((f) => ({ ...f, icon_url: "", icon: randomEmoji() }))} title="Remove uploaded icon" className="flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-xs text-fg-muted hover:text-red transition-colors cursor-pointer">
                        <X size={12} /> Remove
                      </button>
                    )}
                  </div>
                  {!form.icon_url && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-fg-muted">or emoji:</span>
                      <input className="w-14 rounded-lg border border-border bg-bg-secondary px-2 py-1 text-center text-sm" value={form.icon} onChange={(e) => setForm((f) => ({ ...f, icon: e.target.value }))} maxLength={4} />
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-fg-muted">Color</span>
                  <input type="color" className="h-8 w-8 cursor-pointer rounded-lg border border-border" title="Pick subscription color" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))} />
                </div>
              </div>
            </div>

            {!editTarget && (
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Pay first payment from account</label>
                <select className={inputClass} value={form.account_id} onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))}>
                  <option value="">— None (don&apos;t record transaction) —</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
                </select>
                <p className="mt-1 text-[10px] text-fg-muted">If selected, an expense will be recorded on the start date.</p>
              </div>
            )}

            <input className={inputClass} placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />

            {/* Action buttons row for edit mode */}
            {editTarget && (
              <div className="flex items-center gap-2 rounded-lg border border-border-light px-3 py-2">
                <button type="button" title={editTarget.active ? "Pause this subscription" : "Resume this subscription"} onClick={async () => { await handleToggleActive(editTarget); setEditTarget(null); }} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-bg-secondary hover:text-fg transition-colors cursor-pointer">
                  {editTarget.active ? <Pause size={12} /> : <Play size={12} />}
                  {editTarget.active ? "Pause" : "Resume"}
                </button>
                {editTarget.active && (
                  <button type="button" title="Record a payment for this subscription" onClick={() => { setPayTarget(editTarget); setPayAccountId(accounts[0]?.id ?? ""); }} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-emerald-50 hover:text-green transition-colors cursor-pointer dark:hover:bg-emerald-500/10">
                    <CreditCard size={12} /> Record Payment
                  </button>
                )}
                <div className="flex-1" />
                <button type="button" title="Delete this subscription permanently" onClick={() => setDeleteTarget(editTarget)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-red-50 hover:text-red transition-colors cursor-pointer dark:hover:bg-red-500/10">
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => { setAddOpen(false); setEditTarget(null); }} className="flex-1">Cancel</Button>
              <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : editTarget ? "Save" : "Add"}</Button>
            </div>
          </form>
        )}
      </DialogContent>
      </Dialog>
    </div>
  );
}
