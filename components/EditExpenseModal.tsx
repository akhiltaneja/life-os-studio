"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { TagInput } from "@/components/ui/TagInput";
import { CategoryCloud } from "@/components/CategoryCloud";
import { updateTransaction, getAllTags } from "@/lib/supabase";
import { CATEGORIES } from "@/lib/types";
import type { Transaction, TransactionType, Currency } from "@/lib/types";

export function EditExpenseModal({
  transaction,
  onClose
}: {
  transaction: Transaction | null;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [txId, setTxId] = useState<string>("");

  const [form, setForm] = useState({
    title: "", amount: "", type: "expense" as TransactionType, category: "Other",
    account_id: "", currency: "INR" as Currency, date: new Date().toISOString().split("T")[0], notes: "",
  });

  useEffect(() => {
    if (transaction) {
      getAllTags().then((t) => {
        setTagSuggestions(t.map((tag: any) => typeof tag === 'string' ? tag : tag.name));
      }).catch(console.error);

      setTxId(transaction.id);
      setForm({
        title: transaction.title || "",
        amount: transaction.amount ? transaction.amount.toString() : "0",
        type: transaction.type || "expense",
        category: transaction.category || "Other",
        account_id: transaction.account_id || "",
        currency: transaction.currency || "INR",
        date: transaction.date || new Date().toISOString().split("T")[0],
        notes: transaction.notes || "",
      });
      setTags(transaction.tags || []);
    }
  }, [transaction]);

  const inputClass = "w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40";

  function handleClose() {
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateTransaction(txId, {
        title: form.title,
        amount: Number(form.amount),
        type: form.type,
        category: form.category,
        currency: form.currency,
        date: form.date,
        notes: form.notes,
        tags: tags,
      });
      onClose();
      window.location.reload(); // Quick refresh to show updated data
    } catch (err) {
      console.error(err);
      alert("Failed to update transaction");
    } finally {
      setSaving(false);
    }
  }

  if (!transaction) return null;

  return (
    <Modal open={true} title="Edit Transaction" onClose={handleClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Title</label>
          <input
            autoFocus
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={inputClass}
            placeholder="e.g. Coffee"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Amount</label>
            <CurrencyInput
              currency={form.currency}
              value={form.amount}
              onChange={(val) => setForm({ ...form, amount: val })}
              onCurrencyChange={(curr) => setForm({ ...form, currency: curr })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Date</label>
            <input
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>
        <CategoryCloud
          value={form.category}
          onChange={(cat) => setForm({ ...form, category: cat })}
        />

        <div className="space-y-1.5 z-50">
          <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Tags</label>
          <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Notes (Optional)</label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className={inputClass}
            placeholder="Additional details..."
          />
        </div>
        <div className="pt-2">
          <Button type="submit" className="w-full h-10" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
