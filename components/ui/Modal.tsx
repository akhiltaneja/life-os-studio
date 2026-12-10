"use client";
import { useEffect } from "react";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}

export function Modal({ open, onClose, title, children, className }: ModalProps) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (open) document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className={cn("relative z-10 w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl", className)}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-semibold text-fg">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-fg-muted hover:bg-bg-secondary hover:text-fg cursor-pointer">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
