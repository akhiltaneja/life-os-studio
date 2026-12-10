import { supabase } from "@/lib/supabase";
import type { Account, Transaction } from "@/lib/types";

export async function readAllPages<T>(readPage: (from: number, to: number) => Promise<T[]>, size = 500): Promise<T[]> {
  if (!Number.isInteger(size) || size < 1) throw new Error("Page size must be a positive integer.");
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const page = await readPage(from, from + size - 1);
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

export async function getAccountDirectoryData(): Promise<{ accounts: Account[]; transactions: Transaction[] }> {
  const [accounts, transactions] = await Promise.all([
    readAllPages<Account>(async (from, to) => {
      const { data, error } = await supabase.from("accounts").select("*").order("id").range(from, to);
      if (error) throw error;
      return data ?? [];
    }),
    readAllPages<Transaction>(async (from, to) => {
      const { data, error } = await supabase.from("transactions").select("*").order("id").range(from, to);
      if (error) throw error;
      return data ?? [];
    }),
  ]);
  return { accounts, transactions };
}
