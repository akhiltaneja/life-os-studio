import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type { Account, Transaction, Budget, Investment, InvestmentPayment, Transfer, Subscription } from "./types";

let _client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!_client) {
    if (typeof window === "undefined") throw new Error("Finance data is available through the Studio browser session.");
    _client = createClient(new URL("/api/finance-data", window.location.origin).href, "studio-cookie", {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: sessionFetch },
    });
  }
  return _client;
}

let renew: Promise<boolean> | undefined;
async function sessionFetch(input: RequestInfo | URL, init?: RequestInit) {
  const run = () => fetch(input, { ...init, credentials: "same-origin", cache: "no-store" });
  const first = await run();
  if (first.status !== 401 || first.headers.get("X-Studio-Can-Renew") !== "1") return first;
  const refresh = () => fetch("/api/workspace", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: true }), cache: "no-store",
  }).then(r => r.ok);
  renew ??= Promise.resolve(navigator.locks
    ? navigator.locks.request("life-os-studio-auth", async () => {
      const current = await fetch("/api/finance-data/rest/v1/accounts?limit=0", { cache: "no-store" });
      return current.status !== 401 || refresh();
    })
    : refresh()).finally(() => { renew = undefined; });
  return await renew ? run() : first;
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return getClient()[prop as keyof SupabaseClient];
  },
});

// ─── Categories ───

export interface FinanceCategory {
  id: string;
  name: string;
  color: string;
  icon: string | null;
  is_archived: boolean;
  created_at: string;
}

export async function getFinanceCategories(): Promise<FinanceCategory[]> {
  const { data, error } = await supabase
    .from("finance_categories")
    .select("*")
    .order("created_at");
  if (error) {
    console.error("Error fetching categories:", error);
    return []; // Fallback to empty if table missing
  }
  return data ?? [];
}

export async function createFinanceCategory(category: Omit<FinanceCategory, "id" | "created_at">): Promise<FinanceCategory> {
  const { data, error } = await supabase
    .from("finance_categories")
    .insert(category)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateFinanceCategory(id: string, updates: Partial<FinanceCategory>): Promise<FinanceCategory> {
  const { data, error } = await supabase
    .from("finance_categories")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ─── Accounts ───

export async function getAccounts(): Promise<Account[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .order("created_at");
  if (error) throw error;
  return data ?? [];
}

export async function updateAccountBalance(
  id: string,
  balance: number
): Promise<Account> {
  const { data, error } = await supabase
    .from("accounts")
    .update({ balance })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createAccount(
  account: Omit<Account, "id" | "created_at">
): Promise<Account> {
  const startingBalance = account.balance ?? 0;
  // Store account with zero balance — derive balance from transactions instead.
  const { data, error } = await supabase
    .from("accounts")
    .insert({ ...account, balance: 0 })
    .select()
    .single();
  if (error) throw error;

  // If a non-zero starting balance was provided, record it as an "Opening Balance" income transaction.
  if (startingBalance !== 0) {
    await addTransaction({
      title: "Opening Balance",
      amount: Math.abs(startingBalance),
      type: startingBalance > 0 ? "income" : "expense",
      category: "Other",
      account_id: data.id,
      currency: account.currency,
      date: new Date().toISOString().split("T")[0],
      notes: "Initial account balance",
    });
  }
  return data;
}

export async function updateAccount(
  id: string,
  updates: Partial<Omit<Account, "id" | "created_at">>
): Promise<Account> {
  const { data, error } = await supabase
    .from("accounts")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteAccount(id: string): Promise<void> {
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error) throw error;
}

// ─── Transactions ───

export async function getTransactions(): Promise<Transaction[]> {
  const transactions: Transaction[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await supabase.from("transactions")
      .select("*, account:accounts(*)").order("date", { ascending: false }).order("id")
      .range(offset, offset + size - 1);
    if (error) throw error;
    transactions.push(...data);
    if (data.length < size) return transactions;
  }
}

export async function addTransaction(
  tx: Omit<Transaction, "id" | "created_at" | "account">
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .insert(tx)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTransaction(
  id: string,
  tx: Partial<Omit<Transaction, "id" | "created_at" | "account">>
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .update(tx)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw error;
}

// getAllTags moved to bottom of file — merges localStorage + DB tags

// Add transaction + adjust account balance (handles cross-currency)
export async function addTransactionWithBalance(
  tx: Omit<Transaction, "id" | "created_at" | "account">,
  exchangeRate?: number
): Promise<Transaction> {
  const accounts = await getAccounts();
  const account = accounts.find((a) => a.id === tx.account_id);
  if (!account) throw new Error("Account not found");

  // Convert amount to account's currency if they differ
  let balanceAmount = tx.amount;
  if (tx.currency !== account.currency && exchangeRate && exchangeRate > 0) {
    if (tx.currency === "INR" && account.currency === "USD") {
      balanceAmount = tx.amount / exchangeRate;
    } else if (tx.currency === "USD" && account.currency === "INR") {
      balanceAmount = tx.amount * exchangeRate;
    }
  }

  const delta = tx.type === "income" ? balanceAmount : -balanceAmount;
  await updateAccountBalance(
    account.id,
    Math.round((account.balance + delta) * 100) / 100
  );
  return addTransaction(tx);
}

// ─── Budgets ───

export async function getBudgets(): Promise<Budget[]> {
  const { data, error } = await supabase
    .from("budgets")
    .select("*")
    .order("category");
  if (error) throw error;
  return data ?? [];
}

export async function updateBudget(
  id: string,
  updates: Partial<Omit<Budget, "id" | "created_at">>
): Promise<Budget> {
  const { data, error } = await supabase
    .from("budgets")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function addBudget(
  budget: Omit<Budget, "id" | "created_at">
): Promise<Budget> {
  const { data, error } = await supabase
    .from("budgets")
    .insert(budget)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ─── Investments ───

export async function getInvestments(): Promise<Investment[]> {
  const { data, error } = await supabase
    .from("investments")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addInvestment(
  inv: Omit<Investment, "id" | "created_at">
): Promise<Investment> {
  const { data, error } = await supabase
    .from("investments")
    .insert(inv)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateInvestment(
  id: string,
  inv: Partial<Omit<Investment, "id" | "created_at">>
): Promise<Investment> {
  const { data, error } = await supabase
    .from("investments")
    .update(inv)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteInvestment(id: string): Promise<void> {
  const { error } = await supabase.from("investments").delete().eq("id", id);
  if (error) throw error;
}

export async function getInvestment(id: string): Promise<Investment | null> {
  const { data, error } = await supabase
    .from("investments")
    .select("*")
    .eq("id", id)
    .single();
  if (error) return null;
  return data;
}

// ─── Investment Payments ───

export async function getInvestmentPayments(investmentId: string): Promise<InvestmentPayment[]> {
  const { data, error } = await supabase
    .from("investment_payments")
    .select("*")
    .eq("investment_id", investmentId)
    .order("date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addInvestmentPayment(
  payment: Omit<InvestmentPayment, "id" | "created_at">
): Promise<InvestmentPayment> {
  const { data, error } = await supabase
    .from("investment_payments")
    .insert(payment)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteInvestmentPayment(id: string): Promise<void> {
  const { error } = await supabase.from("investment_payments").delete().eq("id", id);
  if (error) throw error;
}

// ─── Transfers ───

export async function getTransfers(): Promise<Transfer[]> {
  const { data, error } = await supabase
    .from("transfers")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function performTransfer(
  fromAccountId: string,
  toAccountId: string,
  fromAmount: number,
  toAmount: number,
  exchangeRate: number | null,
  date: string,
  notes?: string
): Promise<Transfer> {
  const accounts = await getAccounts();
  const from = accounts.find((a) => a.id === fromAccountId);
  const to = accounts.find((a) => a.id === toAccountId);
  if (!from || !to) throw new Error("Account not found");

  await Promise.all([
    updateAccountBalance(
      from.id,
      Math.round((from.balance - fromAmount) * 100) / 100
    ),
    updateAccountBalance(
      to.id,
      Math.round((to.balance + toAmount) * 100) / 100
    ),
  ]);

  const { data, error } = await supabase
    .from("transfers")
    .insert({
      from_account_id: fromAccountId,
      to_account_id: toAccountId,
      from_amount: fromAmount,
      to_amount: toAmount,
      exchange_rate: exchangeRate,
      date,
      notes,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTransfer(
  id: string,
  oldTransfer: Transfer,
  updates: { from_account_id: string; to_account_id: string; from_amount: number; to_amount: number; exchange_rate: number | null; date: string; notes?: string }
): Promise<Transfer> {
  // Reverse old balance changes on the OLD accounts, then apply new on the NEW accounts.
  const accounts = await getAccounts();
  const oldFrom = accounts.find((a) => a.id === oldTransfer.from_account_id);
  const oldTo = accounts.find((a) => a.id === oldTransfer.to_account_id);
  if (!oldFrom || !oldTo) throw new Error("Old account not found");

  // Reverse old in-memory
  const balances = new Map<string, number>();
  balances.set(oldFrom.id, Math.round((oldFrom.balance + oldTransfer.from_amount) * 100) / 100);
  balances.set(oldTo.id, Math.round(((balances.get(oldTo.id) ?? oldTo.balance) - oldTransfer.to_amount) * 100) / 100);

  // Apply new in-memory
  const newFrom = accounts.find((a) => a.id === updates.from_account_id);
  const newTo = accounts.find((a) => a.id === updates.to_account_id);
  if (!newFrom || !newTo) throw new Error("New account not found");
  balances.set(newFrom.id, Math.round(((balances.get(newFrom.id) ?? newFrom.balance) - updates.from_amount) * 100) / 100);
  balances.set(newTo.id, Math.round(((balances.get(newTo.id) ?? newTo.balance) + updates.to_amount) * 100) / 100);

  await Promise.all(
    Array.from(balances.entries()).map(([accId, bal]) => updateAccountBalance(accId, bal))
  );

  const { data, error } = await supabase
    .from("transfers")
    .update({
      from_account_id: updates.from_account_id,
      to_account_id: updates.to_account_id,
      from_amount: updates.from_amount,
      to_amount: updates.to_amount,
      exchange_rate: updates.exchange_rate,
      date: updates.date,
      notes: updates.notes,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTransfer(id: string, transfer: Transfer): Promise<void> {
  // Reverse balance changes
  const accounts = await getAccounts();
  const from = accounts.find((a) => a.id === transfer.from_account_id);
  const to = accounts.find((a) => a.id === transfer.to_account_id);
  if (from) await updateAccountBalance(from.id, Math.round((from.balance + transfer.from_amount) * 100) / 100);
  if (to) await updateAccountBalance(to.id, Math.round((to.balance - transfer.to_amount) * 100) / 100);

  const { error } = await supabase.from("transfers").delete().eq("id", id);
  if (error) throw error;
}

// ─── Subscriptions ───

export async function getSubscriptions(): Promise<Subscription[]> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function addSubscription(
  sub: Omit<Subscription, "id" | "created_at">
): Promise<Subscription> {
  const { data, error } = await supabase
    .from("subscriptions")
    .insert(sub)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSubscription(
  id: string,
  sub: Partial<Omit<Subscription, "id" | "created_at">>
): Promise<Subscription> {
  const { data, error } = await supabase
    .from("subscriptions")
    .update(sub)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSubscription(id: string): Promise<void> {
  const { error } = await supabase.from("subscriptions").delete().eq("id", id);
  if (error) throw error;
}

// ─── Icon Upload ───

export async function uploadIcon(file: File): Promise<string> {
  const ext = file.name.split(".").pop() ?? "png";
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("icons")
    .upload(fileName, file, { cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return "/api/finance-data/storage/v1/object/authenticated/icons/" + encodeURIComponent(fileName);
}

// ─── Tags (localStorage for now, will move to user profile later) ───

const TAGS_KEY = "finflow_user_tags";
export const DEFAULT_FINANCE_TAG_COLOR = "#64748b";

const LEGACY_DEFAULT_FINANCE_TAG_COLORS = new Set(["#8b5cf6", "#3b82f6"]);
const RETIRED_FINANCE_TAGS = new Set(["Statement Import"]);

import type { FinanceTag } from "./types";

function normalizeFinanceTag(tag: FinanceTag): FinanceTag {
  const color = tag.color?.toLowerCase();
  if (!color || LEGACY_DEFAULT_FINANCE_TAG_COLORS.has(color)) {
    return { ...tag, color: DEFAULT_FINANCE_TAG_COLOR };
  }
  return tag;
}

export async function getAllTags(): Promise<FinanceTag[]> {
  const tagsMap = new Map<string, FinanceTag>();

  // 1. From localStorage (user-created tags)
  try {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(TAGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.length > 0 && typeof parsed[0] === "string") {
          // Migration from old string[]
          parsed.forEach((t: string) => {
            if (RETIRED_FINANCE_TAGS.has(t)) return;
            tagsMap.set(t, { id: crypto.randomUUID(), name: t, color: DEFAULT_FINANCE_TAG_COLOR });
          });
          localStorage.setItem(TAGS_KEY, JSON.stringify(Array.from(tagsMap.values())));
        } else {
          let needsLocalMigration = false;
          parsed.forEach((t: FinanceTag) => {
            if (RETIRED_FINANCE_TAGS.has(t.name)) {
              needsLocalMigration = true;
              return;
            }
            const normalized = normalizeFinanceTag(t);
            if (normalized.color !== t.color) needsLocalMigration = true;
            tagsMap.set(normalized.name, normalized);
          });
          if (needsLocalMigration) {
            localStorage.setItem(TAGS_KEY, JSON.stringify(Array.from(tagsMap.values())));
          }
        }
      }
    }
  } catch { /* ignore */ }

  // 2. From DB (tags already used on transactions)
  try {
    const { data } = await supabase.from("transactions").select("tags");
    let needsSave = false;
    (data ?? []).forEach((row: { tags?: string[] | null }) => {
      (row.tags ?? []).forEach((t) => {
        if (t && !RETIRED_FINANCE_TAGS.has(t) && !tagsMap.has(t)) {
          tagsMap.set(t, { id: crypto.randomUUID(), name: t, color: DEFAULT_FINANCE_TAG_COLOR });
          needsSave = true;
        }
      });
    });
    if (needsSave && typeof window !== "undefined") {
      localStorage.setItem(TAGS_KEY, JSON.stringify(Array.from(tagsMap.values())));
    }
  } catch { /* ignore if tags column missing */ }

  return Array.from(tagsMap.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function saveTags(tags: FinanceTag[]): void {
  try {
    if (typeof window === "undefined") return;
    localStorage.setItem(TAGS_KEY, JSON.stringify(tags));
  } catch {
    // silently fail
  }
}
