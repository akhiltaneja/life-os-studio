"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthLabel } from "@/lib/finance-dashboard";

type MonthPickerProps = {
  months: string[];
  value: string;
  onChange: (month: string) => void;
  compact?: boolean;
};

export function MonthPicker({ months, value, onChange, compact = false }: MonthPickerProps) {
  const currentIndex = Math.max(0, months.indexOf(value));
  const newerMonth = currentIndex > 0 ? months[currentIndex - 1] : null;
  const olderMonth = currentIndex < months.length - 1 ? months[currentIndex + 1] : null;

  return (
    <div className="inline-flex items-center gap-0.5 rounded-md border border-border bg-card px-0.5">
      <button
        type="button"
        onClick={() => olderMonth && onChange(olderMonth)}
        disabled={!olderMonth}
        className="grid size-7 place-items-center rounded-full text-fg-muted transition hover:bg-bg-secondary hover:text-fg disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Previous month"
      >
        <ChevronLeft className="size-4" />
      </button>
      <label className="sr-only" htmlFor="finance-month-picker">Finance month</label>
      <select
        id="finance-month-picker"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`cursor-pointer appearance-none bg-transparent px-2 text-center font-semibold text-fg outline-none ${compact ? "text-xs" : "text-sm"}`}
      >
        {months.map((month) => (
          <option key={month} value={month} className="bg-card text-fg">
            {formatMonthLabel(month)}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => newerMonth && onChange(newerMonth)}
        disabled={!newerMonth}
        className="grid size-7 place-items-center rounded-full text-fg-muted transition hover:bg-bg-secondary hover:text-fg disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Next month"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
