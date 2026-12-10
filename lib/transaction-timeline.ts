import type { Currency, Transaction } from "@/lib/types";

export type TransactionDay = {
  date: string;
  transactions: Transaction[];
  expenses: Partial<Record<Currency, number>>;
  income: Partial<Record<Currency, number>>;
  transferCount: number;
};

// Group the recorded calendar date, not a timezone-shifted timestamp. Never
// combine currencies or count a transfer as spending/income in daily totals.
export function groupTransactionsByDate(transactions: readonly Transaction[]): TransactionDay[] {
  const days = new Map<string, TransactionDay>();
  for (const transaction of transactions) {
    const date = transaction.date.slice(0, 10);
    let day = days.get(date);
    if (!day) {
      day = { date, transactions: [], expenses: {}, income: {}, transferCount: 0 };
      days.set(date, day);
    }
    day.transactions.push(transaction);
    if (transaction.type === "transfer") {
      day.transferCount += 1;
    } else {
      const totals = transaction.type === "expense" ? day.expenses : day.income;
      totals[transaction.currency] = (totals[transaction.currency] ?? 0) + transaction.amount;
    }
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function transactionDayLabel(date: string, weekday = false): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date || "Undated";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    ...(weekday ? { weekday: "long" } : { day: "numeric", month: "long", year: "numeric" }),
  }).format(parsed);
}
