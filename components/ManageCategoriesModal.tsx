"use client";

import { useState, useEffect } from "react";
import { Modal } from "@/components/ui/Modal";
import { getFinanceCategories, createFinanceCategory, updateFinanceCategory, FinanceCategory } from "@/lib/supabase";
import { Plus, Edit2, Archive, Loader2 } from "lucide-react";
import { CATEGORY_META } from "@/lib/types";

export function ManageCategoriesModal({ onClose }: { onClose: () => void }) {
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit / Create State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#8b5cf6");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const dbCats = await getFinanceCategories();
      setCategories(dbCats);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function startEdit(cat: FinanceCategory) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
  }

  function startCreate() {
    setEditingId("new");
    setEditName("");
    setEditColor("#8b5cf6");
  }

  async function save() {
    if (!editName.trim()) return;
    setIsSaving(true);
    try {
      if (editingId === "new") {
        await createFinanceCategory({
          name: editName.trim(),
          color: editColor,
          icon: "📦",
          is_archived: false,
        });
      } else if (editingId) {
        await updateFinanceCategory(editingId, {
          name: editName.trim(),
          color: editColor,
        });
      }
      setEditingId(null);
      await load();
    } catch (e) {
      console.error(e);
      alert("Failed to save category. Make sure you ran the SQL setup script!");
    } finally {
      setIsSaving(false);
    }
  }

  async function archive(id: string, currentlyArchived: boolean) {
    try {
      await updateFinanceCategory(id, { is_archived: !currentlyArchived });
      await load();
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <Modal open={true} title="Manage Categories" onClose={onClose} className="max-w-xl">
      <div className="space-y-6">

        {!editingId && (
          <button
            type="button"
            onClick={startCreate}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-border/60 bg-bg-secondary/50 hover:bg-bg-secondary text-sm font-medium text-fg transition-colors"
          >
            <Plus size={16} />
            Add New Category
          </button>
        )}

        <div className="space-y-2">
          <p className="text-xs font-medium text-fg-muted mb-3">Your Categories</p>

          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="animate-spin text-fg-muted" /></div>
          ) : categories.length === 0 ? (
            <div className="text-center py-8 text-sm text-fg-muted">
              No categories found. Run the SQL script to seed defaults.
              <br/>
              <span className="text-xs opacity-70">(Currently falling back to hardcoded types)</span>
            </div>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden bg-card">
              <div className="max-h-[40vh] overflow-y-auto">
                <table className="w-full text-left">
                  <thead className="sticky top-0 bg-bg-secondary/90 backdrop-blur-sm z-10 shadow-sm">
                    <tr className="border-b border-border">
                      <th className="px-4 py-3 text-[11px] font-semibold text-fg-muted uppercase tracking-wider">Name</th>
                      <th className="px-4 py-3 text-[11px] font-semibold text-fg-muted uppercase tracking-wider w-24">Color</th>
                      <th className="px-4 py-3 text-[11px] font-semibold text-fg-muted uppercase tracking-wider w-24 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {editingId === "new" && (
                      <tr className="bg-bg-secondary/30">
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={e => setEditName(e.target.value)}
                            className="w-full rounded-md border border-border bg-bg-secondary px-2 py-1.5 text-sm text-fg focus:outline-none focus:ring-1 focus:ring-accent/40"
                            placeholder="New category..."
                            autoFocus
                          />
                        </td>
                        <td className="px-4 py-2">
                          <div className="h-6 w-8 rounded overflow-hidden border border-border">
                            <input
                              type="color"
                              value={editColor}
                              onChange={e => setEditColor(e.target.value)}
                              className="w-[150%] h-[150%] -ml-[25%] -mt-[25%] cursor-pointer"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-3">
                            <button type="button" onClick={() => setEditingId(null)} className="text-xs font-medium text-fg-muted hover:text-fg transition-colors">Cancel</button>
                            <button type="button" onClick={save} disabled={isSaving || !editName.trim()} className="text-xs font-medium text-accent-foreground hover:text-accent-foreground/80 transition-colors disabled:opacity-50">Save</button>
                          </div>
                        </td>
                      </tr>
                    )}
                  {categories.map(cat => (
                    <tr key={cat.id} className={`hover:bg-bg-secondary/30 transition-colors ${cat.is_archived && editingId !== cat.id ? 'opacity-50' : ''}`}>
                      {editingId === cat.id ? (
                        <>
                          <td className="px-4 py-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={e => setEditName(e.target.value)}
                              className="w-full rounded-md border border-border bg-bg-secondary px-2 py-1.5 text-sm text-fg focus:outline-none focus:ring-1 focus:ring-accent/40"
                              autoFocus
                            />
                          </td>
                          <td className="px-4 py-2">
                            <div className="h-6 w-8 rounded overflow-hidden border border-border">
                              <input
                                type="color"
                                value={editColor}
                                onChange={e => setEditColor(e.target.value)}
                                className="w-[150%] h-[150%] -ml-[25%] -mt-[25%] cursor-pointer"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-2">
                            <div className="flex items-center justify-end gap-3">
                              <button type="button" onClick={() => setEditingId(null)} className="text-xs font-medium text-fg-muted hover:text-fg transition-colors">Cancel</button>
                              <button type="button" onClick={save} disabled={isSaving || !editName.trim()} className="text-xs font-medium text-accent-foreground hover:text-accent-foreground/80 transition-colors disabled:opacity-50">Save</button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3">
                            <span className="text-sm font-medium text-fg">{cat.name}</span>
                            {cat.is_archived && <span className="ml-2 text-[10px] bg-red-500/10 text-red-500 px-1.5 py-0.5 rounded">Archived</span>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: cat.color }} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-3">
                              <button
                                type="button"
                                onClick={() => startEdit(cat)}
                                className="text-fg-muted hover:text-fg transition-colors"
                                title="Edit"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => archive(cat.id, cat.is_archived)}
                                className="text-fg-muted hover:text-red-500 transition-colors"
                                title={cat.is_archived ? "Unarchive" : "Archive"}
                              >
                                <Archive size={14} />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
