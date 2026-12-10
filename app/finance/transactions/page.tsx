"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { PlusIcon as Plus, SearchIconC as Search, PencilIconC as Pencil, TrashIconC as Trash2, TagIconC as Tag, XIconC as X } from "@/components/ui/Icons";
import { Button } from "@/components/ui/Button";
import { MonthlyTransactionView } from "@/components/finance/MonthlyTransactionView";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DEFAULT_FINANCE_TAG_COLOR, getAccounts, getTransactions, getTransfers, addTransactionWithBalance, updateTransaction, deleteTransaction, updateTransfer, deleteTransfer, getAllTags, saveTags } from "@/lib/supabase";
import { getUsdToInrRate } from "@/lib/exchange-rate";
import { formatUSD } from "@/lib/utils";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { CATEGORIES } from "@/lib/types";
import type { Account, Transaction, Transfer, TransactionType, Currency, FinanceTag } from "@/lib/types";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [rate, setRate] = useState(85);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [filterType, setFilterType] = useState<"all" | TransactionType>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Transaction | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Tags
  const [allTags, setAllTags] = useState<FinanceTag[]>([]);
  const [formTags, setFormTags] = useState<string[]>([]);
  const [filterTag, setFilterTag] = useState("");
  const [manageTagsOpen, setManageTagsOpen] = useState(false);
  const [editTagTarget, setEditTagTarget] = useState<FinanceTag | null>(null);
  const [tagForm, setTagForm] = useState({ name: "", color: DEFAULT_FINANCE_TAG_COLOR });
  const [tagInput, setTagInput] = useState("");
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);

  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [editTransferTarget, setEditTransferTarget] = useState<Transfer | null>(null);
  const [tf, setTf] = useState({ from: "", to: "", amount: "", rate: "", currency: "INR" as Currency, date: new Date().toISOString().split("T")[0] });

  const load = () => {
    setLoading(true);
    setLoadError("");
    Promise.all([getTransactions(), getTransfers(), getAccounts(), getUsdToInrRate(), getAllTags()])
      .then(([t, tf, a, r, tags]) => {
        setTransfers(tf);
        setAccounts(a);
        setRate(r);
        setAllTags(tags);

        // Combine transactions and mapped transfers
        const combined = [
          ...t,
          ...tf.map((transfer) => {
            const fromAcc = a.find((acc) => acc.id === transfer.from_account_id);
            const toAcc = a.find((acc) => acc.id === transfer.to_account_id);
            return {
              id: transfer.id,
              title: `Transfer: ${fromAcc?.name ?? "Unknown"} → ${toAcc?.name ?? "Unknown"}`,
              amount: transfer.from_amount,
              currency: fromAcc?.currency ?? "INR",
              type: "transfer",
              category: "Other",
              account_id: transfer.from_account_id,
              date: transfer.date,
              created_at: transfer.created_at ?? transfer.date,
            } as unknown as Transaction;
          })
        ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        setTransactions(combined);
      })
      .catch((error) => { console.error(error); setLoadError("We couldn’t load your transactions. Please try again."); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = transactions.filter((t) => {
    const ms = t.title.toLowerCase().includes(search.toLowerCase()) || t.category.toLowerCase().includes(search.toLowerCase());
    const mt = filterType === "all" || t.type === filterType;
    const mtag = !filterTag || (t.tags && t.tags.includes(filterTag));
    return ms && mt && mtag;
  });

  const toUSD = (t: Transaction) => t.currency === "INR" ? t.amount / rate : t.amount;
  const totalIncome = filtered.filter((t) => t.type === "income").reduce((s, t) => s + toUSD(t), 0);
  const totalExpenses = filtered.filter((t) => t.type === "expense").reduce((s, t) => s + toUSD(t), 0);

  // Form state
  const [form, setForm] = useState({
    title: "", amount: "", type: "expense" as TransactionType, category: "Other",
    account_id: "", currency: "INR" as Currency, date: new Date().toISOString().split("T")[0], notes: "",
  });
  const [saving, setSaving] = useState(false);

  function toggleTag(tag: string) {
    setFormTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleCreateAndAddTag(name: string) {
    const newName = name.trim();
    if (!newName) return;
    const newTag = { id: crypto.randomUUID(), name: newName, color: DEFAULT_FINANCE_TAG_COLOR };
    const updatedTags = [...allTags, newTag];
    setAllTags(updatedTags);
    saveTags(updatedTags);
    toggleTag(newName);
    setTagInput("");
  }

  function handleSaveTag(e: React.FormEvent) {
    e.preventDefault();
    if (!tagForm.name.trim()) return;
    const newName = tagForm.name.trim();

    let updatedTags;
    if (editTagTarget) {
      updatedTags = allTags.map((t) => t.id === editTagTarget.id ? { ...t, name: newName, color: tagForm.color } : t);
      // Update formTags if the name changed
      if (newName !== editTagTarget.name) {
        setFormTags(prev => prev.map(t => t === editTagTarget.name ? newName : t));
      }
    } else {
      if (allTags.some((t) => t.name.toLowerCase() === newName.toLowerCase())) return; // prevent dupes
      updatedTags = [...allTags, { id: crypto.randomUUID(), name: newName, color: tagForm.color }];
    }

    setAllTags(updatedTags);
    saveTags(updatedTags);
    setTagForm({ name: "", color: DEFAULT_FINANCE_TAG_COLOR });
    setEditTagTarget(null);
  }

  function handleDeleteTag(id: string) {
    const tagToDelete = allTags.find((t) => t.id === id);
    if (!tagToDelete) return;
    const updatedTags = allTags.filter((t) => t.id !== id);
    setAllTags(updatedTags);
    saveTags(updatedTags);
    setFormTags(prev => prev.filter(t => t !== tagToDelete.name));
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await addTransactionWithBalance({
        title: form.title, amount: parseFloat(form.amount), currency: form.currency,
        type: form.type, category: form.category, account_id: form.account_id,
        date: form.date, notes: form.notes || undefined, tags: formTags.length > 0 ? formTags : undefined,
      }, rate);
      setAddOpen(false);
      setForm({ title: "", amount: "", type: "expense", category: "Other", account_id: "", currency: "INR", date: new Date().toISOString().split("T")[0], notes: "" });
      setFormTags([]);
      load();
    } catch (err) {
      console.error("Failed to add transaction:", err);
      alert("Failed to save transaction. Make sure the tags column exists in Supabase!");
    } finally { setSaving(false); }
  }

  function openEdit(t: Transaction) {
    if (t.type === "transfer") {
      const transfer = transfers.find((tr) => tr.id === t.id);
      if (transfer) {
        setTf({
          from: transfer.from_account_id,
          to: transfer.to_account_id,
          amount: String(transfer.from_amount),
          rate: transfer.exchange_rate ? String(transfer.exchange_rate) : "",
          currency: t.currency as Currency,
          date: transfer.date,
        });
        setShowDeleteConfirm(false);
        setEditTransferTarget(transfer);
      }
      return;
    }
    setForm({
      title: t.title, amount: String(t.amount), type: t.type as TransactionType,
      category: t.category, account_id: t.account_id, currency: t.currency as Currency,
      date: t.date, notes: t.notes ?? "",
    });
    setFormTags(t.tags ?? []);
    setTagInput("");
    setShowDeleteConfirm(false);
    setEditTarget(t);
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
    setSaving(true);
    try {
      const fromAcc = accounts.find((a) => a.id === tf.from);
      const toAcc = accounts.find((a) => a.id === tf.to);
      if (!fromAcc || !toAcc) return;

      const enteredAmt = parseFloat(tf.amount);
      const exRate = parseFloat(tf.rate) || rate;
      const crossCurrency = fromAcc.currency !== toAcc.currency;

      // Convert entered amount to each account's native currency
      const fromAmt = convertCurrency(enteredAmt, tf.currency, fromAcc.currency, exRate);
      const toAmt = convertCurrency(enteredAmt, tf.currency, toAcc.currency, exRate);

      await updateTransfer(editTransferTarget.id, editTransferTarget, {
        from_account_id: tf.from,
        to_account_id: tf.to,
        from_amount: fromAmt,
        to_amount: toAmt,
        exchange_rate: crossCurrency ? exRate : null,
        date: tf.date,
      });
      setEditTransferTarget(null);
      load();
    } finally { setSaving(false); }
  }

  async function handleDeleteTransfer() {
    if (!editTransferTarget) return;
    setSaving(true);
    try {
      await deleteTransfer(editTransferTarget.id, editTransferTarget);
      setEditTransferTarget(null);
      setShowDeleteConfirm(false);
      load();
    } finally { setSaving(false); }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await updateTransaction(editTarget.id, {
        title: form.title, amount: parseFloat(form.amount), currency: form.currency,
        type: form.type, category: form.category, account_id: form.account_id,
        date: form.date, notes: form.notes || undefined, tags: formTags.length > 0 ? formTags : undefined,
      });
      setEditTarget(null);
      setForm({ title: "", amount: "", type: "expense", category: "Other", account_id: "", currency: "INR", date: new Date().toISOString().split("T")[0], notes: "" });
      setFormTags([]);
      load();
    } catch (err) {
      console.error("Failed to update transaction:", err);
      alert("Failed to update transaction. Make sure the tags column exists in Supabase!");
    } finally { setSaving(false); }
  }

  async function handleDelete() {
    if (!editTarget) return;
    await deleteTransaction(editTarget.id);
    setEditTarget(null);
    setShowDeleteConfirm(false);
    load();
  }

  const inputClass = "w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";
  const filterClass = "h-10 min-w-0 cursor-pointer rounded-full border border-border bg-card px-3 text-sm font-medium text-fg focus:outline-none focus:ring-2 focus:ring-fg/20";

  // Tags selector for forms
  const tagSelectorElement = (() => {
    const suggestedTags = allTags.filter((t) => !formTags.includes(t.name) && t.name.toLowerCase().includes(tagInput.toLowerCase()));
    const exactMatch = allTags.some((t) => t.name.toLowerCase() === tagInput.toLowerCase());

    return (
      <div className="relative">
        <label className="mb-1 block text-xs text-fg-muted">Tags</label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {formTags.map((tag) => {
            const tagObj = allTags.find(x => x.name === tag);
            const color = tagObj?.color || DEFAULT_FINANCE_TAG_COLOR;
            return (
              <span key={tag} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium" style={{ backgroundColor: color + "20", color: color }}>
                {tag}
                <button type="button" onMouseDown={(e) => { e.preventDefault(); toggleTag(tag); }} className="hover:opacity-70 transition-opacity cursor-pointer"><X size={10} /></button>
              </span>
            );
          })}
        </div>
        <div className="relative">
          <Tag size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            className="w-full rounded-lg border border-border bg-bg-secondary py-2 pl-8 pr-3 text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40"
            placeholder="Select or type to create..."
            value={tagInput}
            onChange={(e) => { setTagInput(e.target.value); setTagDropdownOpen(true); }}
            onFocus={() => setTagDropdownOpen(true)}
            onBlur={() => setTimeout(() => setTagDropdownOpen(false), 200)}
            onKeyPress={(e) => { if (e.key === "Enter") e.preventDefault(); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (suggestedTags.length > 0 && tagInput) {
                  toggleTag(suggestedTags[0].name);
                  setTagInput("");
                } else if (tagInput && !exactMatch) {
                  handleCreateAndAddTag(tagInput);
                }
              }
            }}
          />
        </div>

        {tagDropdownOpen && (
          <div className="mt-1 w-full rounded-lg border border-border bg-bg-primary p-1 shadow-sm max-h-48 overflow-y-auto animate-in fade-in slide-in-from-top-1">
            {suggestedTags.map((t) => (
              <button
                key={t.id}
                type="button"
                className="w-full text-left px-3 py-2 text-xs text-fg hover:bg-bg-secondary rounded-md cursor-pointer flex items-center gap-2"
                onMouseDown={(e) => { e.preventDefault(); toggleTag(t.name); setTagInput(""); setTagDropdownOpen(false); }}
              >
                <div className="h-2 w-2 rounded-full" style={{ backgroundColor: t.color }} />
                {t.name}
              </button>
            ))}
            {tagInput && !exactMatch && (
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs text-fg hover:bg-bg-secondary rounded-md cursor-pointer font-medium"
                onMouseDown={(e) => { e.preventDefault(); handleCreateAndAddTag(tagInput); setTagDropdownOpen(false); }}
              >
                + Create "{tagInput}"
              </button>
            )}
            <div className="my-1 border-t border-border" />
            <button
              type="button"
              className="w-full text-left px-3 py-2 text-xs text-fg-muted hover:text-fg hover:bg-bg-secondary rounded-md cursor-pointer"
              onMouseDown={(e) => { e.preventDefault(); setManageTagsOpen(true); setTagDropdownOpen(false); }}
            >
              Manage Tags...
            </button>
          </div>
        )}
      </div>
    );
  })();

  return (
    <div className="space-y-6 [font-family:var(--font-sans)]">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-9 tracking-tight text-fg">Transactions</h1>
          <p className="mt-1 text-sm text-fg-muted">Income, expenses and transfers by date.</p>
        </div>
        <Button onClick={() => { setForm((f) => ({ ...f, account_id: accounts[0]?.id ?? "" })); setFormTags([]); setTagInput(""); setAddOpen(true); }} className="h-10 px-4">
          <Plus size={16} /> Add transaction
        </Button>
      </header>

      <details className="group/summary rounded-xl border border-border">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 text-sm font-medium text-fg hover:bg-bg-secondary focus-visible:outline-2 focus-visible:outline-fg [&::-webkit-details-marker]:hidden">
          Cash flow summary
          <span className="flex items-center gap-2 text-xs font-normal text-fg-muted">USD equivalent <ChevronDown size={16} className="transition-transform group-open/summary:rotate-180" /></span>
        </summary>
        <section aria-label="Cash flow summary" className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border px-4 py-5 lg:grid-cols-4">
        {[
          { label: "Income", value: formatUSD(totalIncome), detail: `${filtered.filter(t => t.type === "income").length} incoming`, color: "text-green" },
          { label: "Expenses", value: formatUSD(totalExpenses), detail: `${filtered.filter(t => t.type === "expense").length} outgoing`, color: "text-fg" },
          { label: "Net cash flow", value: formatUSD(totalIncome - totalExpenses), detail: search || filterType !== "all" || filterTag ? "Matching transactions" : "All dates", color: "text-fg" },
          { label: "Transactions", value: String(filtered.length), detail: "Including transfers", color: "text-fg" },
        ].map(stat => <div key={stat.label} className="min-w-0">
          <p className="text-sm text-fg-muted">{stat.label}</p>
          <p className={`mt-1 text-xl font-semibold tabular-nums tracking-tight ${stat.color}`}>{loading || loadError ? "—" : stat.value}</p>
          <p className="mt-1 text-xs text-fg-muted">{stat.detail}</p>
        </div>)}
        </section>
      </details>

      <div className="rounded-2xl border border-border bg-card p-3 sm:p-4">
        <div className="mb-6 space-y-2">
          <div className="life-search relative">
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted" />
            <input aria-label="Search transactions" className="h-11 w-full bg-transparent pl-11 pr-10 text-base text-fg placeholder:text-fg-muted focus:outline-none" placeholder="Search transactions" value={search} onChange={(e) => setSearch(e.target.value)} />
            {search ? <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="absolute right-1 top-1 flex size-10 items-center justify-center rounded-lg text-fg-muted hover:text-fg"><X size={16} /></button> : null}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select aria-label="Sort transactions" className={filterClass} value={sortOrder} onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <select aria-label="Transaction type" className={filterClass} value={filterType} onChange={(e) => setFilterType(e.target.value as typeof filterType)}>
              <option value="all">All types</option>
              <option value="income">Incoming</option>
              <option value="expense">Outgoing</option>
              <option value="transfer">Transfers</option>
            </select>
            <select aria-label="Filter by tag" className={`${filterClass} max-w-full sm:max-w-56`} value={filterTag} onChange={(e) => setFilterTag(e.target.value)}>
              <option value="">All tags</option>
              {allTags.map(tag => <option key={tag.id} value={tag.name}>{tag.name}</option>)}
            </select>
            {(search || filterType !== "all" || filterTag || sortOrder !== "newest") ? <button type="button" onClick={() => { setSearch(""); setFilterType("all"); setFilterTag(""); setSortOrder("newest"); }} className="min-h-10 rounded-lg px-3 text-sm font-medium text-fg-muted hover:bg-card hover:text-fg focus-visible:outline-2 focus-visible:outline-fg">Reset filters</button> : null}
          </div>
        </div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-fg-muted">
          <p role="status">{loading ? "Loading activity…" : loadError ? "Activity unavailable" : `${filtered.length} transactions · all dates`}</p>
          <p>Summary in USD equivalent · daily totals in original currency</p>
        </div>
        {loading ? (
          <div className="flex h-40 items-center justify-center" role="status" aria-label="Loading transactions"><div className="size-6 animate-spin rounded-full border-2 border-fg border-t-transparent" /></div>
        ) : loadError ? (
          <div role="alert" className="py-12 text-center"><p className="text-sm text-fg">{loadError}</p><Button variant="secondary" onClick={load} className="mt-4">Try again</Button></div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center"><p className="text-lg font-medium text-fg">No transactions found</p><p className="mt-1 text-sm text-fg-muted">Try another search or reset your filters.</p></div>
        ) : (
          <MonthlyTransactionView transactions={filtered} accounts={accounts} rate={rate} onEdit={openEdit} sortOrder={sortOrder} />
        )}
      </div>

      {/* Add modal */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
          </DialogHeader>
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["income", "expense"] as TransactionType[]).map((t) => (
              <button key={t} type="button" onClick={() => setForm((f) => ({ ...f, type: t }))}
                className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize cursor-pointer transition-colors ${form.type === t ? (t === "income" ? "border-green bg-emerald-50 text-green dark:bg-emerald-500/10" : "border-red bg-red-50 text-red dark:bg-red-500/10") : "border-border text-fg-muted"}`}>
                {t}
              </button>
            ))}
          </div>
          <input className={inputClass} placeholder="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
          <div className="grid grid-cols-2 gap-3">
            <CurrencyInput value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} required />
            <input type="date" className={inputClass} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select className={inputClass} value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className={inputClass} value={form.account_id} onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))} required>
              <option value="">Select account</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          {tagSelectorElement}
          <input className={inputClass} placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)} className="flex-1">Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1">{saving ? "Saving..." : "Add"}</Button>
          </div>
        </form>
      </DialogContent>
      </Dialog>

      {/* Edit modal */}
      <Dialog open={!!editTarget} onOpenChange={(open) => { if(!open) { setEditTarget(null); setShowDeleteConfirm(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Transaction</DialogTitle>
          </DialogHeader>
        {showDeleteConfirm ? (
          <div className="space-y-4">
            <p className="text-sm text-fg-muted">Are you sure you want to delete <strong className="text-fg">{editTarget?.title}</strong>? This cannot be undone.</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)} className="flex-1">Cancel</Button>
              <Button variant="destructive" onClick={handleDelete} className="flex-1">Delete</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(["income", "expense"] as TransactionType[]).map((t) => (
                <button key={t} type="button" onClick={() => setForm((f) => ({ ...f, type: t }))}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize cursor-pointer transition-colors ${form.type === t ? (t === "income" ? "border-green bg-emerald-50 text-green dark:bg-emerald-500/10" : "border-red bg-red-50 text-red dark:bg-red-500/10") : "border-border text-fg-muted"}`}>
                  {t}
                </button>
              ))}
            </div>
            <input className={inputClass} placeholder="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
            <div className="grid grid-cols-2 gap-3">
              <CurrencyInput value={form.amount} onChange={(v) => setForm((f) => ({ ...f, amount: v }))} currency={form.currency} onCurrencyChange={(c) => setForm((f) => ({ ...f, currency: c }))} required />
              <input type="date" className={inputClass} value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select className={inputClass} value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className={inputClass} value={form.account_id} onChange={(e) => setForm((f) => ({ ...f, account_id: e.target.value }))} required>
                <option value="">Select account</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            {tagSelectorElement}
            <input className={inputClass} placeholder="Notes (optional)" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />

            {/* Action bar with delete */}
            <div className="flex items-center justify-between rounded-lg border border-border-light px-3 py-2">
              <button type="button" onClick={() => setShowDeleteConfirm(true)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-red-50 hover:text-red transition-colors cursor-pointer dark:hover:bg-red-500/10">
                <Trash2 size={12} /> Delete
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditTarget(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
      </Dialog>

      {/* Edit Transfer modal */}
      <Dialog open={!!editTransferTarget} onOpenChange={(open) => { if(!open) { setEditTransferTarget(null); setShowDeleteConfirm(false); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Transfer</DialogTitle>
          </DialogHeader>
        {showDeleteConfirm ? (
          <div className="space-y-4">
            <p className="text-sm text-fg-muted">Are you sure you want to delete this transfer? This cannot be undone.</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)} className="flex-1">Cancel</Button>
              <Button variant="destructive" onClick={handleDeleteTransfer} disabled={saving} className="flex-1">{saving ? "Deleting..." : "Delete"}</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleEditTransfer} className="space-y-4">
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

            {/* Action bar with delete */}
            <div className="flex items-center justify-between rounded-lg border border-border-light px-3 py-2">
              <button type="button" onClick={() => setShowDeleteConfirm(true)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-red-50 hover:text-red transition-colors cursor-pointer dark:hover:bg-red-500/10">
                <Trash2 size={12} /> Delete
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditTransferTarget(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
              </div>
            </div>
          </form>
        )}
        </DialogContent>
      </Dialog>

      {/* Manage Tags Modal */}
      <Dialog open={manageTagsOpen} onOpenChange={(open) => { if(!open) { setManageTagsOpen(false); setEditTagTarget(null); setTagForm({ name: "", color: DEFAULT_FINANCE_TAG_COLOR }); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Tags</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <form onSubmit={handleSaveTag} className="flex items-end gap-2">
              <div className="flex-1">
                <label className="mb-1 block text-xs text-fg-muted">Tag Name</label>
                <input className={inputClass} placeholder="E.g. Vacation" value={tagForm.name} onChange={(e) => setTagForm((f) => ({ ...f, name: e.target.value }))} required />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Color</label>
                <input type="color" className="h-9 w-12 rounded cursor-pointer bg-transparent border-0 p-0" value={tagForm.color} onChange={(e) => setTagForm((f) => ({ ...f, color: e.target.value }))} />
              </div>
              <Button type="submit" disabled={!tagForm.name.trim()}>{editTagTarget ? "Update" : "Add"}</Button>
              {editTagTarget && (
                <Button type="button" variant="secondary" onClick={() => { setEditTagTarget(null); setTagForm({ name: "", color: DEFAULT_FINANCE_TAG_COLOR }); }}>Cancel</Button>
              )}
            </form>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              <p className="text-xs font-semibold text-fg">Existing Tags</p>
              {allTags.length === 0 ? (
                <p className="text-xs text-fg-muted">No tags created yet.</p>
              ) : (
                <div className="space-y-1">
                  {allTags.map((tag) => (
                    <div key={tag.id} className="flex items-center justify-between rounded-lg border border-border bg-bg-secondary px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: tag.color }} />
                        <span className="text-sm text-fg font-medium">{tag.name}</span>
                      </div>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => { setEditTagTarget(tag); setTagForm({ name: tag.name, color: tag.color }); }} className="p-1.5 text-fg-muted hover:text-fg cursor-pointer rounded-md hover:bg-border transition-colors">
                          <Pencil size={12} />
                        </button>
                        <button type="button" onClick={() => handleDeleteTag(tag.id)} className="p-1.5 text-fg-muted hover:text-red cursor-pointer rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
