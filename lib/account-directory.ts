import type { Account, Currency, Transaction } from "@/lib/types";

export type AccountSection = "banks" | "cards" | "other" | "unassigned";
export type CurrencyTotals = Partial<Record<Currency, number>>;
export type AccountProfile = {
  id: string;
  account: Account;
  source: string;
  name: string;
  subtitle: string;
  section: AccountSection;
  color: string;
  mark: string;
  transactions: Transaction[];
};

type Source = Omit<AccountProfile, "id" | "account" | "transactions" | "source">;
const SOURCES: Record<string, Source> = {
  hdfc: { name: "HDFC Bank", subtitle: "Bank activity", section: "banks", color: "#245c87", mark: "H" },
  jupiter: { name: "Jupiter", subtitle: "Federal Bank", section: "banks", color: "#c85c42", mark: "J" },
  "hdfc-card": { name: "HDFC Credit Cards", subtitle: "HDFC-tagged card activity", section: "cards", color: "#245c87", mark: "H" },
  "hdfc-swiggy": { name: "HDFC Swiggy", subtitle: "Credit card", section: "cards", color: "#9a5846", mark: "H" },
  "amazon-card": { name: "ICICI Amazon Pay", subtitle: "Credit card", section: "cards", color: "#8b403a", mark: "a" },
  "icici-card": { name: "ICICI Credit Card", subtitle: "ICICI-tagged · card unspecified", section: "cards", color: "#9a5b2c", mark: "i" },
  "sbi-card": { name: "SBI Card", subtitle: "Credit card", section: "cards", color: "#286c91", mark: "SBI" },
  shared: { name: "Shared activity", subtitle: "Multiple sources · counted once", section: "unassigned", color: "#676b70", mark: "↔" },
};

function sourceFor(transaction: Transaction, account: Account): string {
  if (account.type === "crypto" || /\bcash\b/i.test(account.name)) return "ledger";
  // Source tags, not merchant names or free-form notes. A payment from an
  // Amazon Pay wallet is not evidence of an ICICI credit-card transaction.
  const tags = (transaction.tags ?? []).map(tag => tag.trim().toLowerCase());
  const hasHdfc = tags.some(tag => tag === "hdfc" || tag.startsWith("hdfc ") || tag === "autopay ₹1,000 monthly (hdfc)");
  const swiggy = tags.includes("hdfc swiggy card");
  const amazon = tags.includes("amazon pay");
  const icici = tags.includes("icici");
  const sbi = tags.includes("sbi");
  const jupiter = tags.includes("jupiter");
  const crypto = tags.includes("crypto");
  const institutions = [hasHdfc, amazon || icici, sbi, jupiter, crypto].filter(Boolean).length;
  if (institutions > 1) return "shared";
  if (account.type === "credit_card") {
    if (hasHdfc) return swiggy ? "hdfc-swiggy" : "hdfc-card";
    if (amazon) return "amazon-card";
    if (icici) return "icici-card";
    if (sbi) return "sbi-card";
  } else {
    if (hasHdfc) return "hdfc";
    if (jupiter) return "jupiter";
  }
  return "unassigned";
}

/** Disjoint views of existing ledger rows. No account mutation or allocation of
 * a consolidated row across its contributing sources takes place here. */
export function buildAccountDirectory(accounts: Account[], transactions: Transaction[]): AccountProfile[] {
  const profiles: AccountProfile[] = [];
  for (const account of accounts) {
    const buckets = new Map<string, Transaction[]>();
    for (const transaction of transactions.filter(row => row.account_id === account.id)) {
      const source = sourceFor(transaction, account);
      const rows = buckets.get(source) ?? [];
      rows.push(transaction);
      buckets.set(source, rows);
    }
    if (!buckets.size) buckets.set("ledger", []);
    for (const [source, rows] of buckets) {
      const definition = SOURCES[source];
      const other = account.type === "crypto" || /\bcash\b/i.test(account.name);
      profiles.push({
        id: `${account.id}~${source}`, account, source,
        name: definition?.name ?? account.name,
        subtitle: definition?.subtitle ?? (source === "unassigned" ? "Source not assigned" : other ? "Ledger account" : "Bank not specified"),
        section: definition?.section ?? (source === "unassigned" ? "unassigned" : other ? "other" : account.type === "credit_card" ? "cards" : "banks"),
        color: definition?.color ?? "#606b62",
        mark: definition?.mark ?? (account.type === "crypto" ? "₿" : /cash/i.test(account.name) ? "₹" : account.name[0]),
        transactions: [...rows].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)),
      });
    }
  }
  return profiles.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function sourceTotals(rows: Transaction[], type: "income" | "expense"): CurrencyTotals {
  return rows.reduce<CurrencyTotals>((totals, row) => {
    if (row.type === type) totals[row.currency] = (totals[row.currency] ?? 0) + row.amount;
    return totals;
  }, {});
}

export function sourceMonthlySpending(rows: Transaction[], currency: Currency) {
  const months = new Map<string, number>();
  for (const row of rows) {
    if (row.type !== "expense" || row.currency !== currency) continue;
    const month = row.date.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + row.amount);
  }
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
}

export function sourcePeriodFilter(rows: Transaction[], period: string, now = new Date()): Transaction[] {
  if (period === "all") return rows;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).formatToParts(now);
  const year = Number(parts.find(part => part.type === "year")!.value);
  const month = Number(parts.find(part => part.type === "month")!.value);
  const thisMonth = `${year}-${String(month).padStart(2, "0")}`;
  const last = new Date(Date.UTC(year, month - 2, 1));
  const prefix = period === "this_month" ? thisMonth : period === "last_month" ? `${last.getUTCFullYear()}-${String(last.getUTCMonth() + 1).padStart(2, "0")}` : period === "this_year" ? `${year}-` : period;
  return rows.filter(row => row.date.startsWith(prefix));
}

export function activityCsv(rows: Transaction[], accountName: string): string {
  const cell = (value: string | number) => {
    const text = String(value);
    const safe = typeof value === "string" && /^[\s]*[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [["Date", "Description", "Amount", "Currency", "Type", "Category", "Account", "Tags", "Notes"], ...rows.map(row => [row.date, row.title, row.type === "expense" ? -row.amount : row.amount, row.currency, row.type, row.category, accountName, (row.tags ?? []).join("; "), row.notes ?? ""])].map(row => row.map(cell).join(",")).join("\r\n");
}
