"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { createCoffeeBean } from "@/app/actions/coffee";
import type { CoffeeBean } from "@/lib/coffee-db";

export function AddBeanModal({ isOpen, onClose, onSaved }: { isOpen: boolean, onClose: () => void, onSaved: (b: CoffeeBean) => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const formData = new FormData(e.currentTarget);
    const data = {
      name: formData.get("name") as string,
      roaster: formData.get("roaster") as string,
      country: formData.get("country") as string,
      region: formData.get("region") as string,
      processing: formData.get("processing") as string,
      roast_level: formData.get("roast_level") as string,
      price: Number(formData.get("price")) || null,
      rating_overall: Number(formData.get("rating_overall")) || null,
      is_favorite: formData.get("is_favorite") === "on",
      buy_again: formData.get("buy_again") === "on",
      tasting_notes: (formData.get("tasting_notes") as string).split(",").map(s => s.trim()).filter(Boolean),
      personal_notes: formData.get("personal_notes") as string,
      image_url: formData.get("image_url") as string,

      // Defaults/nulls for omitted fields in basic form
      farm: null, altitude: null, variety: null,
      timeline_date: String(formData.get("timeline_date") || "") || null,
      purchase_date: null, purchased_from: null,
      weight: Number(formData.get("weight")) || null, rating_espresso: null, rating_milk: null,
      dial_in_difficulty: null, recipe_used: null, grinder: null, espresso_machine: null
    };

    try {
      const photos = formData.getAll("photos").filter((entry): entry is File => entry instanceof File && entry.size > 0);
      if (photos.length > 5 || photos.some((photo) => photo.size > 3 * 1024 * 1024 || !["image/jpeg", "image/png"].includes(photo.type))) {
        setError("Choose up to five JPG or PNG photos, each at most 3 MB.");
        return;
      }

      const newBean = await createCoffeeBean(data);
      newBean.coffee_photos = [];
      for (const [index, photo] of photos.entries()) {
        const upload = new FormData();
        upload.set("photo", photo);
        const photo_index = index + 1;
        try {
          const response = await fetch(`/coffee/photos/${newBean.id}/${photo_index}`, { method: "POST", body: upload });
          if (response.ok) newBean.coffee_photos.push({ photo_index });
        } catch (error) {
          console.error("Coffee photo upload failed", error);
        }
      }
      if (newBean.coffee_photos.length !== photos.length) alert("Coffee saved. Some photos did not upload.");
      onSaved(newBean);
    } catch (err) {
      console.error(err);
      setError("Couldn't save the coffee. Reload the collection to check before retrying.");
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl w-full max-w-lg border border-border overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-6 border-b border-border">
          <h2 className="text-xl font-bold text-fg">Add New Coffee</h2>
          <button onClick={onClose} className="p-2 text-fg-muted hover:bg-card-hover rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75dvh] overflow-y-auto">
          <p className="rounded-lg border border-border bg-bg-secondary px-3 py-2 text-sm text-fg-muted">Entries, notes, and photos you save here are visible in the public Coffee Journal.</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Bean Name *</label>
              <input required name="name" type="text" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="e.g. Guji Anasora" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Roaster *</label>
              <input required name="roaster" type="text" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="e.g. Tim Wendelboe" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Country</label>
              <input name="country" type="text" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="e.g. Ethiopia" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Processing</label>
              <input name="processing" type="text" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="e.g. Washed" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Tasting Notes (comma separated)</label>
            <input name="tasting_notes" type="text" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="e.g. Jasmine, Peach, Bergamot" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="space-y-1 text-sm">
              <span>Timeline date</span>
              <input name="timeline_date" type="date" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm" />
            </label>
            <label className="space-y-1 text-sm">
              <span>Weight per bag (g)</span>
              <input name="weight" type="number" min="1" step="1" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Rating (1-5)</label>
              <input name="rating_overall" type="number" step="0.1" min="1" max="5" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="4.5" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Price ($)</label>
              <input name="price" type="number" step="0.01" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="24.00" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Roast</label>
              <select name="roast_level" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none">
                <option value="">Unknown</option>
                <option value="Light">Light</option>
                <option value="Medium-Light">Medium-Light</option>
                <option value="Medium">Medium</option>
                <option value="Medium-Dark">Medium-Dark</option>
                <option value="Dark">Dark</option>
              </select>
            </div>
          </div>

          <label className="block space-y-1 text-sm">
            <span>Photos</span>
            <input name="photos" type="file" multiple accept="image/jpeg,image/png" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm" />
          </label>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Image URL</label>
            <input name="image_url" type="url" className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="https://..." />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-fg-muted uppercase tracking-wider">Personal Notes</label>
            <textarea name="personal_notes" rows={3} className="w-full p-2.5 rounded-lg border border-border bg-bg-secondary text-sm focus:ring-2 focus:ring-ring outline-none" placeholder="Thoughts on dialing in, best recipes..." />
          </div>

          <div className="flex items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" name="is_favorite" className="w-4 h-4 rounded border-border text-fg focus:ring-ring" />
              <span className="text-sm font-medium text-fg">Mark as Favorite</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" name="buy_again" className="w-4 h-4 rounded border-border text-fg focus:ring-ring" />
              <span className="text-sm font-medium text-fg">Buy Again</span>
            </label>
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="pt-4 flex justify-end gap-3 border-t border-border mt-6">
            <Button type="button" onClick={onClose} variant="ghost" className="text-fg-muted hover:text-[#4a3b32]">Cancel</Button>
            <Button type="submit" disabled={loading} className="bg-primary hover:bg-primary/85 text-primary-foreground">
              {loading ? "Saving..." : "Save Bean"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
