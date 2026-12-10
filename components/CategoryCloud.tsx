"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Search, Settings2, Check } from "lucide-react";
import { CATEGORY_META } from "@/lib/types";
import { getFinanceCategories, FinanceCategory } from "@/lib/supabase";
import { ManageCategoriesModal } from "./ManageCategoriesModal";

interface CategoryCloudProps {
  value: string;
  onChange: (category: string) => void;
}

export function CategoryCloud({ value, onChange }: CategoryCloudProps) {
  const [search, setSearch] = useState("");
  const [manageOpen, setManageOpen] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setIsOpen(false);
    }
    if (isOpen) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isOpen]);

  // Load from DB, fallback to CATEGORY_META
  const loadCategories = async () => {
    try {
      const dbCats = await getFinanceCategories();
      if (dbCats.length > 0) {
        setCategories(dbCats.filter(c => !c.is_archived));
      } else {
        // Fallback mapping if DB is empty
        const fallback = Object.entries(CATEGORY_META).map(([name, meta]) => ({
          id: name,
          name,
          color: meta.color,
          icon: meta.icon,
          is_archived: false,
          created_at: new Date().toISOString()
        }));
        setCategories(fallback);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const filtered = useMemo(() => {
    return categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  }, [categories, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-fg">Category</h3>
        <button
          type="button"
          onClick={() => setManageOpen(true)}
          className="flex items-center gap-1.5 text-xs text-fg-muted hover:text-fg transition-colors"
        >
          <Settings2 size={14} />
          Manage
        </button>
      </div>

      <div className="relative" ref={wrapRef}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" size={16} />
          <input
            type="text"
            placeholder="Search categories..."
            value={isOpen ? search : value || "Select a category..."}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => {
              setIsOpen(true);
              setSearch("");
            }}
            className="w-full rounded-xl border border-border bg-bg-secondary pl-10 pr-4 py-2.5 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40 cursor-text"
          />
        </div>

        {isOpen && (
          <div className="absolute z-50 top-full left-0 right-0 mt-2 p-3 bg-card border border-border shadow-xl rounded-xl">
            <div className="flex flex-wrap gap-1.5 max-h-[160px] overflow-y-auto pr-1 pb-1">
              {filtered.map(cat => {
                const isSelected = value === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onChange(cat.name);
                      setIsOpen(false);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition-all duration-200 ${
                      isSelected
                        ? 'border-accent bg-accent/10 shadow-[0_0_10px_rgba(var(--accent-rgb),0.2)]'
                        : 'border-border/60 hover:border-border text-fg-muted hover:text-fg'
                    }`}
                    style={isSelected ? { borderColor: cat.color, backgroundColor: `${cat.color}15`, color: '#fff' } : {}}
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className={isSelected ? "" : "opacity-90"}>{cat.name}</span>
                    {isSelected && <Check size={12} style={{ color: cat.color }} />}
                  </button>
                )
              })}
              {filtered.length === 0 && (
                <div className="text-sm text-fg-muted w-full text-center py-4">No categories found.</div>
              )}
            </div>
          </div>
        )}
      </div>

      {manageOpen && (
        <ManageCategoriesModal
          onClose={() => {
            setManageOpen(false);
            loadCategories(); // Reload after managing
          }}
        />
      )}
    </div>
  );
}
