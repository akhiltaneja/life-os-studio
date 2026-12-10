import type { Transaction } from "@/lib/types";

export type MonthlyGroup = "quick" | "upi" | "dust" | "refund";

// Only use identifiable descriptions and expense rows; a UPI payment method
// alone does not mean that a known purchase belongs in the miscellaneous UPI card.
export function monthlyGroup(transaction: Transaction): MonthlyGroup | null {
  if (transaction.currency !== "INR") return null;
  const title = transaction.title.toLowerCase();
  const tags = (transaction.tags ?? []).join(" ").toLowerCase();
  if (transaction.type === "income" && /\brefund\b/.test(`${title} ${tags}`)) return "refund";
  if (transaction.type !== "expense") return null;
  const source = `${title} ${tags} ${transaction.notes ?? ""}`.toLowerCase();
  if (/dust transactions|small upi expenses/i.test(title)) return "dust";
  if (Number(transaction.amount) < 200 && /\bupi\b/.test(source) && !/\b(?:credit|debit) card\b|card (?:bill|payment)/.test(source)) return "dust";
  if (transaction.category.toLowerCase() === "groceries" &&
      (/amazon\s*(?:\.in\s*[—–-]\s*)?now|quick commerce grocery|zepto|blinkit|instamart|bigbasket/.test(title) || tags.includes("quick commerce"))) return "quick";
  if (/miscellaneous\s+upi|upi\s+(?:expenses|payments|wallet\s*[–—-])/i.test(title)) return "upi";
  return null;
}

export function groupByMonth(transactions: readonly Transaction[], order: "newest" | "oldest") {
  const months = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    const key = transaction.date.slice(0, 7);
    const items = months.get(key) ?? [];
    items.push(transaction);
    months.set(key, items);
  }
  return [...months.entries()].sort(([a], [b]) => order === "newest" ? b.localeCompare(a) : a.localeCompare(b));
}
