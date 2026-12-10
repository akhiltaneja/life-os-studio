"use client";

import type { Currency } from "@/lib/types";

interface CurrencyInputProps {
  value: string;
  onChange: (value: string) => void;
  currency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  placeholder?: string;
  required?: boolean;
  step?: string;
  className?: string;
}

export function CurrencyInput({
  value,
  onChange,
  currency,
  onCurrencyChange,
  placeholder = "Amount",
  required = false,
  step = "0.01",
  className = "",
}: CurrencyInputProps) {
  return (
    <div className={`relative flex ${className}`}>
      <input
        type="number"
        step={step}
        min="0"
        className="w-full rounded-lg rounded-r-none border border-r-0 border-border bg-bg-secondary px-3 py-2 text-sm text-fg placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-accent/40"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      />
      <select
        value={currency}
        onChange={(e) => onCurrencyChange(e.target.value as Currency)}
        className="rounded-lg rounded-l-none border border-border bg-bg-secondary px-2 py-2 text-xs font-medium text-fg cursor-pointer focus:outline-none focus:ring-2 focus:ring-accent/40"
      >
        <option value="USD">USD</option>
        <option value="INR">INR</option>
      </select>
    </div>
  );
}
