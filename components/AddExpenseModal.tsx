"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { TagInput } from "@/components/ui/TagInput";
import { CategoryCloud } from "@/components/CategoryCloud";
import { getAccounts, addTransactionWithBalance, getAllTags, performTransfer } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { CATEGORIES } from "@/lib/types";
import type { Account, TransactionType, Currency } from "@/lib/types";

type ModalMode = "income" | "expense" | "transfer";

// Event bus — supports optional pre-selected account id and tags
const listeners = new Set<(accountId?: string, tags?: string[]) => void>();
export function openAddExpense(accountId?: string, tags?: string[]) {
  listeners.forEach((fn) => fn(accountId, tags));
}

export function AddExpenseModal() {
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [rate, setRate] = useState(85);
  const [saving, setSaving] = useState(false);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [mode, setMode] = useState<ModalMode>("expense");

  // Transaction form state
  const [form, setForm] = useState({
    title: "", amount: "", type: "expense" as TransactionType, category: "Other",
    account_id: "", currency: "INR" as Currency, date: new Date().toISOString().split("T")[0], notes: "",
  });

  // Transfer form state
  const [tfForm, setTfForm] = useState({
    from: "", to: "", amount: "", currency: "INR" as Currency,
    exchangeRate: "", date: new Date().toISOString().split("T")[0], notes: "",
  });

  useEffect(() => {
    const handler = (accountId?: string, initialTags?: string[]) => {
      Promise.all([
        getAccounts(),
        getUsdToInrRate(),
        getAllTags().catch(() => [] as string[]),
      ])
        .then(([a, r, t]) => {
          setAccounts(a);
          setRate(r);
          setTagSuggestions(t.map((tag: any) => typeof tag === 'string' ? tag : tag.name));
          // Reset forms
          const today = new Date().toISOString().split("T")[0];
          setForm({
            title: "", amount: "", type: "expense", category: "Other",
            account_id: accountId ?? "", currency: "INR", date: today, notes: "",
          });
          setTfForm({
            from: accountId ?? a[0]?.id ?? "", to: a[1]?.id ?? "",
            amount: "", currency: "INR", exchangeRate: r.toFixed(2), date: today, notes: "",
          });
          setTags(initialTags ?? []);
          if (accountId) {
            const acc = a.find((x: Account) => x.id === accountId);
            if (acc) {
              setForm((f) => ({ ...f, account_id: accountId, currency: acc.currency }));
              // Keep transfer currency as INR by default — only set the From account
              setTfForm((f) => ({ ...f, from: accountId }));
            }
          }
          setOpen(true);
        })
        .catch((err) => {
          console.error("Failed to load modal data:", err);
          setOpen(true);
        });
    };
    listeners.add(handler);
    return () => { listeners.delete(handler); };
  }, []);

  const inputClass = "w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  function handleModeChange(m: ModalMode) {
    setMode(m);
    if (m !== "transfer") {
      setForm((f) => ({ ...f, type: m }));
    }
  }

  function handleClose() {
    setOpen(false);
    setMode("expense");
  }

  async function handleSubmitTransaction(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await addTransactionWithBalance({
        title: form.title, amount: parseFloat(form.amount), currency: form.currency,
        type: form.type, category: form.category, account_id: form.account_id,
        date: form.date, notes: form.notes || undefined,
        tags: tags.length > 0 ? tags : undefined,
      }, rate);
      handleClose();
      window.dispatchEvent(new Event("transaction-added"));
    } finally { setSaving(false); }
  }

  // Convert an amount from one currency to another using the exchange rate (1 USD = exRate INR)
  function convertCurrency(amount: number, from: string, to: string, exRate: number): number {
    if (from === to) return amount;
    if (from === "INR" && to === "USD") return Math.round((amount / exRate) * 100) / 100;
    if (from === "USD" && to === "INR") return Math.round(amount * exRate * 100) / 100;
    return amount;
  }

  async function handleSubmitTransfer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fromAcc = accounts.find((a) => a.id === tfForm.from);
      const toAcc = accounts.find((a) => a.id === tfForm.to);
      if (!fromAcc || !toAcc) return;
      const enteredAmt = parseFloat(tfForm.amount);
      const exRate = parseFloat(tfForm.exchangeRate) || rate;
      const crossCurrency = fromAcc.currency !== toAcc.currency;
      // Convert entered amount to each account's native currency
      const fromAmt = convertCurrency(enteredAmt, tfForm.currency, fromAcc.currency, exRate);
      const toAmt = convertCurrency(enteredAmt, tfForm.currency, toAcc.currency, exRate);
      await performTransfer(tfForm.from, tfForm.to, fromAmt, toAmt, crossCurrency ? exRate : null, tfForm.date, tfForm.notes || undefined);
      handleClose();
      window.dispatchEvent(new Event("transaction-added"));
    } finally { setSaving(false); }
  }

  // Determine if cross-currency for transfer view
  const tfFromAcc = accounts.find((a) => a.id === tfForm.from);
  const tfToAcc = accounts.find((a) => a.id === tfForm.to);
  const isCrossCurrency = !!(tfFromAcc && tfToAcc && tfFromAcc.currency !== tfToAcc.currency);

  const modalTitle = mode === "transfer" ? "Transfer Money" : mode === "income" ? "Add Income" : "Add Expense";

  return (
    <Modal open={open} onClose={handleClose} title={modalTitle}>
      {/* Mode selector — 3 tabs */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {(["income", "expense", "transfer"] as ModalMode[]).map((m) => (
          <button key={m} type="button" onClick={() => handleModeChange(m)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize cursor-pointer transition-colors ${
              mode === m
                ? m === "income"
                  ? "border-green bg-emerald-50 text-green dark:bg-emerald-500/10"
                  : m === "expense"
                    ? "border-red bg-red-50 text-red dark:bg-red-500/10"
                    : "border-ring bg-bg-secondary text-fg"
                : "border-border text-fg-muted"
            }`}>
            {m}
          </button>
        ))}
      </div>

      {/* Income / Expense form */}
      {mode !== "transfer" && (
        <form onSubmit={handleSubmitTransaction} className="space-y-4">
          <input className={inputClass} placeholder="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
          <div className="grid grid-cols-2 gap-3">
            <CurrencyInput value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} required />
            <input type="date" className={inputClass} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
          </div>
          <CategoryCloud value={form.category} onChange={(cat) => setForm({ ...form, category: cat })} />
          <div className="space-y-1.5 z-50">
            <select className={inputClass} value={form.account_id} onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))} required>
              <option value="">Select account</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Tags</label>
            <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} placeholder="Add tag and press Enter..." />
          </div>
          <input className={inputClass} placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={handleClose} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : "Add"}</Button>
          </div>
        </form>
      )}

      {/* Transfer form */}
      {mode === "transfer" && (
        <form onSubmit={handleSubmitTransfer} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">From</label>
              <select className={inputClass} value={tfForm.from} onChange={(e) => {
                setTfForm((f) => ({ ...f, from: e.target.value }));
              }} required>
                <option value="">Select account</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">To</label>
              <select className={inputClass} value={tfForm.to} onChange={(e) => setTfForm((f) => ({ ...f, to: e.target.value }))} required>
                <option value="">Select account</option>
                {accounts.filter((a) => a.id !== tfForm.from).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Amount</label>
              <CurrencyInput value={tfForm.amount} onChange={(v) => setTfForm((f) => ({ ...f, amount: v }))} currency={tfForm.currency} onCurrencyChange={(c) => setTfForm((f) => ({ ...f, currency: c }))} required />
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Date</label>
              <input type="date" className={inputClass} value={tfForm.date} onChange={(e) => setTfForm((f) => ({ ...f, date: e.target.value }))} required />
            </div>
          </div>
          {isCrossCurrency && (
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Exchange Rate (1 USD = ? INR)</label>
              <input type="number" step="0.01" className={inputClass} value={tfForm.exchangeRate}
                onChange={(e) => setTfForm((f) => ({ ...f, exchangeRate: e.target.value }))} />
              {(() => {
                const amt = parseFloat(tfForm.amount);
                const exRate = parseFloat(tfForm.exchangeRate) || rate;
                if (!amt || !exRate || !tfFromAcc || !tfToAcc) return null;
                const fromAmt = convertCurrency(amt, tfForm.currency, tfFromAcc.currency, exRate);
                const toAmt = convertCurrency(amt, tfForm.currency, tfToAcc.currency, exRate);
                const fmtFrom = tfFromAcc.currency === "USD"
                  ? `$${fromAmt.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
                  : `₹${fromAmt.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
                const fmtTo = tfToAcc.currency === "USD"
                  ? `$${toAmt.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
                  : `₹${toAmt.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
                return (
                  <p className="mt-1 text-[11px] text-fg-muted">
                    {tfFromAcc.name}: -{fmtFrom} → {tfToAcc.name}: +{fmtTo}
                  </p>
                );
              })()}
            </div>
          )}
          <input className={inputClass} placeholder="Notes (optional)" value={tfForm.notes} onChange={(e) => setTfForm((f) => ({ ...f, notes: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={handleClose} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1">{saving ? "Transferring..." : "Transfer"}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
