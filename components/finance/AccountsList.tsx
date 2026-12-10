"use client";

import { useEffect, useState, useCallback } from "react";
import { PlusIcon as Plus, ArrowRightLeftIconC as ArrowRightLeft } from "@/components/ui/Icons";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getAccounts, getTransactions, getTransfers, performTransfer, createAccount } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import type { Account, Transaction, Transfer, FinanceAccountType, Currency } from "@/lib/types";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { BankAccountTile, CreditCardVisual } from "@/components/finance/AccountVisual";
import { createAccountSnapshots, getLatestMonth } from "@/lib/finance-dashboard";

export function AccountsList({ month }: { month?: string }) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);
  const [transferOpen, setTransferOpen] = useState(false);
  const [tf, setTf] = useState({ from: "", to: "", amount: "", rate: "", currency: "INR" as Currency, date: new Date().toISOString().split("T")[0] });
  const [transferring, setTransferring] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [accForm, setAccForm] = useState({ name: "", type: "checking" as FinanceAccountType, currency: "INR" as Currency, balance: "", color: "#3b82f6", icon: "🏦" });
  const [addingSaving, setAddingSaving] = useState(false);

  const load = useCallback(() => {
    Promise.all([getAccounts(), getTransactions(), getTransfers(), getUsdToInrRate()])
      .then(([a, t, tf, r]) => { setAccounts(a); setTransactions(t); setTransfers(tf); setRate(r); setTf((f) => ({ ...f, rate: r.toFixed(2) })); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const activeMonth = month || getLatestMonth(transactions, transfers);
  const snapshots = createAccountSnapshots(accounts, transactions, transfers, activeMonth, rate);
  const bankAccounts = snapshots.filter(({ account }) => account.type !== "credit_card");
  const creditCards = snapshots.filter(({ account }) => account.type === "credit_card");

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setTransferring(true);
    try {
      const fromAcc = accounts.find((a) => a.id === tf.from);
      const toAcc = accounts.find((a) => a.id === tf.to);
      if (!fromAcc || !toAcc) return;
      const fromAmt = parseFloat(tf.amount);
      const exRate = parseFloat(tf.rate) || 1;
      const toAmt = fromAcc.currency !== toAcc.currency ? Math.round(fromAmt * exRate * 100) / 100 : fromAmt;
      await performTransfer(tf.from, tf.to, fromAmt, toAmt, fromAcc.currency !== toAcc.currency ? exRate : null, tf.date);
      setTransferOpen(false);
      load();
    } finally { setTransferring(false); }
  }

  async function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    setAddingSaving(true);
    try {
      await createAccount({
        name: accForm.name, type: accForm.type, currency: accForm.currency,
        balance: parseFloat(accForm.balance) || 0, color: accForm.color, icon: accForm.icon,
      });
      setAddOpen(false);
      setAccForm({ name: "", type: "checking" as FinanceAccountType, currency: "INR" as Currency, balance: "", color: "#3b82f6", icon: "🏦" });
      load();
    } finally { setAddingSaving(false); }
  }

  const ICON_OPTIONS = ["🏦", "💳", "₿", "👩", "💰", "🏧", "🪙", "📱", "🏠", "💎"];
  const COLOR_OPTIONS = ["#3b82f6", "#ef4444", "#22c55e", "#f59e0b", "#a855f7", "#ec4899", "#06b6d4", "#6366f1"];
  const inputClass = "w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  if (loading) return <div className="flex h-32 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>;

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-fg">Banks &amp; cash</h2>
          <p className="text-xs text-fg-muted">Your money, connected in one place</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => { setTf((f) => ({ ...f, from: accounts[0]?.id ?? "", to: accounts[1]?.id ?? "" })); setTransferOpen(true); }} title="Transfer">
            <ArrowRightLeft size={14} /> <span className="hidden sm:inline">Transfer</span>
          </Button>
          <Button onClick={() => setAddOpen(true)} title="Add Account">
            <Plus size={14} /> Add
          </Button>
        </div>
      </div>

      {bankAccounts.length > 0 ? (
        <div className="hidden-scrollbar flex gap-3 overflow-x-auto pb-2">
          {bankAccounts.map((snapshot) => <BankAccountTile key={snapshot.account.id} snapshot={snapshot} />)}
        </div>
      ) : (
        <Card><p className="py-8 text-center text-sm text-fg-muted">Add your first bank or cash account.</p></Card>
      )}

      {creditCards.length > 0 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-black text-fg">Credit cards</h2>
            <p className="text-xs text-fg-muted">Outstanding and monthly card activity</p>
          </div>
          <div className="hidden-scrollbar flex gap-5 overflow-x-auto pb-3">
            {creditCards.map((snapshot) => <CreditCardVisual key={snapshot.account.id} snapshot={snapshot} />)}
          </div>
        </div>
      )}

      {/* Modals are unchanged but included for functionality */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Account">
        <form onSubmit={handleAddAccount} className="space-y-4">
          <input className={inputClass} placeholder="Account name" value={accForm.name} onChange={(e) => setAccForm((f) => ({ ...f, name: e.target.value }))} required />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Type</label>
              <select className={inputClass} value={accForm.type} onChange={(e) => setAccForm((f) => ({ ...f, type: e.target.value as FinanceAccountType }))}>
                <option value="checking">Checking</option>
                <option value="savings">Savings</option>
                <option value="credit_card">Credit Card</option>
                <option value="crypto">Crypto</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Currency</label>
              <select className={inputClass} value={accForm.currency} onChange={(e) => setAccForm((f) => ({ ...f, currency: e.target.value as Currency }))}>
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Starting Balance</label>
            <CurrencyInput value={accForm.balance} onChange={(v) => setAccForm((f) => ({ ...f, balance: v }))} currency={accForm.currency} onCurrencyChange={(c) => setAccForm((f) => ({ ...f, currency: c }))} placeholder="0.00" />
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Icon</label>
            <div className="flex flex-wrap gap-2">
              {ICON_OPTIONS.map((ic) => (
                <button key={ic} type="button" onClick={() => setAccForm((f) => ({ ...f, icon: ic }))}
                  className={`h-9 w-9 rounded-lg border bg-card text-lg flex items-center justify-center cursor-pointer transition-colors ${accForm.icon === ic ? "border-accent bg-accent/10" : "border-border"}`}>
                  {ic}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button key={c} type="button" onClick={() => setAccForm((f) => ({ ...f, color: c }))}
                  className={`h-7 w-7 rounded-full border-2 cursor-pointer transition-all ${accForm.color === c ? "border-fg scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={addingSaving} className="flex-1">{addingSaving ? "Creating..." : "Create Account"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Transfer Between Accounts">
        <form onSubmit={handleTransfer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">From</label>
              <select className={inputClass} value={tf.from} onChange={(e) => setTf((f) => ({ ...f, from: e.target.value }))}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">To</label>
              <select className={inputClass} value={tf.to} onChange={(e) => setTf((f) => ({ ...f, to: e.target.value }))}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Amount</label>
              <CurrencyInput value={tf.amount} onChange={(v) => setTf((f) => ({ ...f, amount: v }))} currency={tf.currency} onCurrencyChange={(c) => setTf((f) => ({ ...f, currency: c }))} required />
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Exchange Rate</label>
              <input type="number" step="0.01" className={inputClass} value={tf.rate} onChange={(e) => setTf((f) => ({ ...f, rate: e.target.value }))} />
            </div>
          </div>
          <input type="date" className={inputClass} value={tf.date} onChange={(e) => setTf((f) => ({ ...f, date: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setTransferOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={transferring} className="flex-1">{transferring ? "Transferring..." : "Transfer"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
