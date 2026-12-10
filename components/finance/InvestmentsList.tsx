"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PlusIcon as Plus, PencilIconC as Pencil, TrashIconC as Trash2, TrendingUpIcon as TrendingUp, TrendingDownIconC as TrendingDown, ArrowUpRightIconC as ArrowUpRight } from "@/components/ui/Icons";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getInvestments, addInvestment, updateInvestment, deleteInvestment, getAccounts, addTransactionWithBalance } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD, formatDateFull } from "@/lib/utils";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import type { Currency, Account, Investment, InvestmentType } from "@/lib/types";
import { INVESTMENT_TYPE_META } from "@/lib/types";

export function InvestmentsList() {
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Investment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Investment | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "", type: "stocks" as InvestmentType, symbol: "", quantity: "", buy_price: "", current_price: "",
    amount_invested: "", current_value: "", interest_rate: "", maturity_date: "", weight_grams: "",
    borrower: "", currency: "USD" as Currency, date: new Date().toISOString().split("T")[0], notes: "",
    account_id: "",
  });

  const load = () => {
    setLoading(true);
    Promise.all([getInvestments(), getUsdToInrRate(), getAccounts()])
      .then(([inv, r, accs]) => { setInvestments(inv); setRate(r); setAccounts(accs); })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  function resetForm(inv?: Investment) {
    if (inv) {
      setForm({
        name: inv.name, type: inv.type, symbol: inv.symbol ?? "", quantity: String(inv.quantity ?? ""),
        buy_price: String(inv.buy_price), current_price: String(inv.current_price),
        amount_invested: String(inv.amount_invested), current_value: String(inv.current_value),
        interest_rate: String(inv.interest_rate ?? ""), maturity_date: inv.maturity_date ?? "",
        weight_grams: String(inv.weight_grams ?? ""), borrower: inv.borrower ?? "", currency: "USD" as Currency, date: inv.date, notes: inv.notes ?? "",
        account_id: "",
      });
    } else {
      setForm({ name: "", type: "stocks", symbol: "", quantity: "", buy_price: "", current_price: "", amount_invested: "", current_value: "", interest_rate: "", maturity_date: "", weight_grams: "", borrower: "", currency: "USD" as Currency, date: new Date().toISOString().split("T")[0], notes: "", account_id: "" });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const toUSD = (v: number) => form.currency === "INR" ? Math.round((v / rate) * 100) / 100 : v;
      const data = {
        name: form.name, type: form.type, symbol: form.symbol || undefined,
        quantity: form.quantity ? parseFloat(form.quantity) : undefined,
        buy_price: toUSD(parseFloat(form.buy_price) || 0), current_price: toUSD(parseFloat(form.current_price) || 0),
        amount_invested: toUSD(parseFloat(form.amount_invested) || 0), current_value: toUSD(parseFloat(form.current_value) || 0),
        interest_rate: form.interest_rate ? parseFloat(form.interest_rate) : undefined,
        maturity_date: form.maturity_date || undefined, weight_grams: form.weight_grams ? parseFloat(form.weight_grams) : undefined, borrower: form.borrower || undefined,
        date: form.date, notes: form.notes || undefined,
      };
      if (editTarget) { await updateInvestment(editTarget.id, data); }
      else {
        await addInvestment(data);
        if (form.account_id) {
          await addTransactionWithBalance({
            title: `Investment: ${form.name}`,
            amount: parseFloat(form.amount_invested) || 0,
            currency: form.currency,
            type: "expense",
            category: "Crypto & Wallet",
            account_id: form.account_id,
            date: form.date,
            notes: `Investment in ${INVESTMENT_TYPE_META[form.type]?.label ?? form.type}${form.notes ? ` · ${form.notes}` : ""}`,
          }, rate);
        }
      }
      if (editTarget) setEditTarget(null); else setAddOpen(false);
      resetForm();
      load();
    } finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteInvestment(deleteTarget.id);
    setDeleteTarget(null);
    load();
  }

  const inputClass = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  if (loading) return <div className="flex h-32 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-fg">Investments</h2>
        <Button onClick={() => { resetForm(); setAddOpen(true); }}>
          <Plus size={14} /> Add
        </Button>
      </div>

      {investments.length === 0 ? (
        <Card>
          <p className="py-8 text-center text-sm text-fg-muted">No investments yet.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {investments.map((inv) => {
            const meta = INVESTMENT_TYPE_META[inv.type] ?? { label: inv.type, color: "#64748b", icon: "📦" };
            const gain = inv.current_value - inv.amount_invested;
            const ret = inv.amount_invested > 0 ? ((gain / inv.amount_invested) * 100) : 0;
            const isUp = gain >= 0;
            const growthPct = inv.amount_invested > 0
              ? Math.min(100, Math.max(0, (inv.current_value / (inv.amount_invested * 2)) * 100))
              : 50;

            let subInfo = "";
            if (inv.type === "loan" && inv.borrower) subInfo = `Loan to ${inv.borrower}`;
            else if (inv.type === "stocks" && inv.quantity) subInfo = `${inv.quantity} units · ${inv.symbol ?? ""}`;
            else if (inv.type === "fixed_deposit" && inv.interest_rate) subInfo = `${inv.interest_rate}% p.a.`;
            else if (inv.type === "gold" && inv.weight_grams) subInfo = `${inv.weight_grams}g`;
            else if (inv.type === "mutual_funds" && inv.symbol) subInfo = inv.symbol;

            return (
              <Link key={inv.id} href={`/finance/investments/${inv.id}`}>
                <Card className="relative overflow-hidden hover:border-accent/30 shadow-sm transition-all duration-300">
                <div className="absolute top-0 left-0 right-0 h-1 rounded-t-xl" style={{ background: `linear-gradient(90deg, ${meta.color}, ${meta.color}80)` }} />
                <div className="pt-2">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl text-lg border border-border bg-white" style={{ backgroundColor: meta.color + "10" }}>
                        {meta.icon}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-fg">{inv.name}</p>
                        <p className="text-[10px] text-fg-muted">{subInfo || meta.label}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button onClick={(e) => { e.preventDefault(); resetForm(inv); setEditTarget(inv); }} className="rounded-lg p-1.5 text-fg-muted hover:bg-black/5 hover:text-fg transition-opacity">
                        <Pencil size={12} />
                      </button>
                      <button onClick={(e) => { e.preventDefault(); setDeleteTarget(inv); }} className="rounded-lg p-1.5 text-fg-muted hover:bg-red-50 hover:text-red transition-opacity">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-end justify-between mb-3">
                    <div>
                      <p className="text-[10px] text-fg-muted mb-0.5">Current Value</p>
                      <p className="text-lg font-bold text-fg">{formatUSD(inv.current_value)}</p>
                    </div>
                    <div className="text-right">
                      <div className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${isUp ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"}`}>
                        {isUp ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                        {isUp ? "+" : ""}{ret.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <div className="mb-2">
                    <div className="flex items-center justify-between text-[9px] text-fg-muted mb-1">
                      <span>Inv: {formatUSD(inv.amount_invested)}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${growthPct}%`, background: isUp ? `linear-gradient(90deg, ${meta.color}, #22c55e)` : `linear-gradient(90deg, ${meta.color}, #ef4444)` }} />
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
            );
          })}
        </div>
      )}

      {/* Modals are unchanged but included for functionality */}
      <Modal open={addOpen || !!editTarget} onClose={() => { setAddOpen(false); setEditTarget(null); }} title={editTarget ? "Edit Investment" : "Add Investment"}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input className={inputClass} placeholder="Name (e.g. Reliance Industries)" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          {form.type === "loan" ? (
            <select className={inputClass} value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as InvestmentType }))}>
              {(Object.keys(INVESTMENT_TYPE_META) as InvestmentType[]).map((t) => (
                <option key={t} value={t}>{INVESTMENT_TYPE_META[t].label}</option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <select className={inputClass} value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as InvestmentType }))}>
                {(Object.keys(INVESTMENT_TYPE_META) as InvestmentType[]).map((t) => (
                  <option key={t} value={t}>{INVESTMENT_TYPE_META[t].label}</option>
                ))}
              </select>
              <input className={inputClass} placeholder="Symbol (optional)" value={form.symbol} onChange={(e) => setForm((f) => ({ ...f, symbol: e.target.value }))} />
            </div>
          )}
          {form.type === "loan" ? (
            <CurrencyInput value={form.amount_invested} onChange={(v) => setForm((f) => ({ ...f, amount_invested: v, current_value: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} placeholder="Loan Amount" required />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <CurrencyInput value={form.amount_invested} onChange={(v) => setForm((f) => ({ ...f, amount_invested: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} placeholder="Amount Invested" required />
              <CurrencyInput value={form.current_value} onChange={(v) => setForm((f) => ({ ...f, current_value: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} placeholder="Current Value" required />
            </div>
          )}
          {form.type === "stocks" && (
            <div className="grid grid-cols-3 gap-3">
              <input type="number" step="0.01" className={inputClass} placeholder="Qty" value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} />
              <input type="number" step="0.01" className={inputClass} placeholder="Buy Price" value={form.buy_price} onChange={(e) => setForm((f) => ({ ...f, buy_price: e.target.value }))} />
              <input type="number" step="0.01" className={inputClass} placeholder="Current Price" value={form.current_price} onChange={(e) => setForm((f) => ({ ...f, current_price: e.target.value }))} />
            </div>
          )}
          {form.type === "fixed_deposit" && (
            <div className="grid grid-cols-2 gap-3">
              <input type="number" step="0.01" className={inputClass} placeholder="Interest Rate (%)" value={form.interest_rate} onChange={(e) => setForm((f) => ({ ...f, interest_rate: e.target.value }))} />
              <input type="date" className={inputClass} value={form.maturity_date} onChange={(e) => setForm((f) => ({ ...f, maturity_date: e.target.value }))} />
            </div>
          )}
          {form.type === "gold" && (
            <input type="number" step="0.001" className={inputClass} placeholder="Weight (grams)" value={form.weight_grams} onChange={(e) => setForm((f) => ({ ...f, weight_grams: e.target.value }))} />
          )}
          {form.type === "loan" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <input className={inputClass} placeholder="Borrower name" value={form.borrower} onChange={(e) => setForm((f) => ({ ...f, borrower: e.target.value }))} required />
                <input type="number" step="0.1" className={inputClass} placeholder="Interest Rate (%)" value={form.interest_rate} onChange={(e) => setForm((f) => ({ ...f, interest_rate: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-fg-muted">Loan Date</label>
                  <input type="date" className={inputClass} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fg-muted">Due Date (optional)</label>
                  <input type="date" className={inputClass} value={form.maturity_date} onChange={(e) => setForm((f) => ({ ...f, maturity_date: e.target.value }))} />
                </div>
              </div>
            </>
          ) : (
            <input type="date" className={inputClass} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
          )}
          {!editTarget && (
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Pay from account</label>
              <select className={inputClass} value={form.account_id} onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))}>
                <option value="">— None (don&apos;t record transaction) —</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currency})</option>)}
              </select>
            </div>
          )}
          <input className={inputClass} placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => { setAddOpen(false); setEditTarget(null); }} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : editTarget ? "Save" : "Add"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Investment">
        <p className="text-sm text-fg-muted">Delete <strong className="text-fg">{deleteTarget?.name}</strong>?</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} className="flex-1">Cancel</Button>
          <Button variant="destructive" onClick={handleDelete} className="flex-1">Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
