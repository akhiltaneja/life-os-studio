import type { Account, Transaction, Transfer } from "@/lib/types";

export type AccountSnapshot = {
  account: Account;
  balance: number;
  outstanding: number;
  monthIncome: number;
  monthExpenses: number;
  monthTransactions: number;
};

export type CryptoWithdrawal = {
  transfer: Transfer;
  sourceAccount: Account;
  destinationAccount: Account;
  depositedInr: number;
};

export type WithdrawalPeriod = "all" | "this_month" | "last_month" | "this_year";

export type CategoryMonthlySpend = {
  month: string;
  spent: number;
  transactionCount: number;
};

export function toInr(amount: number, currency: string, usdToInr: number): number {
  return currency === "USD" ? amount * usdToInr : amount;
}
export function toAccountCurrency(
  amount: number,
  fromCurrency: string,
  accountCurrency: string,
  usdToInr: number,
): number {
  if (fromCurrency === accountCurrency) return amount;
  if (fromCurrency === "INR" && accountCurrency === "USD") return amount / usdToInr;
  if (fromCurrency === "USD" && accountCurrency === "INR") return amount * usdToInr;
  return amount;
}

export function computeAccountBalance(
  account: Account,
  transactions: Transaction[],
  transfers: Transfer[],
  usdToInr: number,
): number {
  const transactionDelta = transactions
    .filter((transaction) => transaction.account_id === account.id)
    .reduce((total, transaction) => {
      const amount = toAccountCurrency(transaction.amount, transaction.currency, account.currency, usdToInr);
      return total + (transaction.type === "income" ? amount : -amount);
    }, 0);

  const transferDelta = transfers.reduce((total, transfer) => {
    if (transfer.from_account_id === account.id) return total - transfer.from_amount;
    if (transfer.to_account_id === account.id) return total + transfer.to_amount;
    return total;
  }, 0);

  return Math.round((transactionDelta + transferDelta) * 100) / 100;
}

export function getAvailableMonths(transactions: Transaction[], transfers: Transfer[] = []): string[] {
  return Array.from(new Set([
    ...transactions.map((transaction) => transaction.date.slice(0, 7)),
    ...transfers.map((transfer) => transfer.date.slice(0, 7)),
  ].filter(Boolean))).sort((left, right) => right.localeCompare(left));
}

export function getLatestMonth(transactions: Transaction[], transfers: Transfer[] = []): string {
  return getAvailableMonths(transactions, transfers)[0] ?? new Date().toISOString().slice(0, 7);
}

export function getCryptoWithdrawals(
  accounts: Account[],
  transfers: Transfer[],
  usdToInr: number,
): CryptoWithdrawal[] {
  const accountById = new Map(accounts.map((account) => [account.id, account]));

  return transfers
    .flatMap((transfer) => {
      const sourceAccount = accountById.get(transfer.from_account_id);
      const destinationAccount = accountById.get(transfer.to_account_id);

      if (
        !sourceAccount
        || !destinationAccount
        || sourceAccount.type !== "crypto"
        || destinationAccount.type === "crypto"
      ) {
        return [];
      }

      return [{
        transfer,
        sourceAccount,
        destinationAccount,
        depositedInr: toInr(transfer.to_amount, destinationAccount.currency, usdToInr),
      }];
    })
    .sort((left, right) => right.transfer.date.localeCompare(left.transfer.date));
}

export function filterCryptoWithdrawalsByPeriod(
  withdrawals: CryptoWithdrawal[],
  period: WithdrawalPeriod,
  referenceDate = new Date(),
): CryptoWithdrawal[] {
  if (period === "all") return withdrawals;

  const year = referenceDate.getUTCFullYear();
  const monthIndex = referenceDate.getUTCMonth();
  const thisMonth = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const previousMonthDate = new Date(Date.UTC(year, monthIndex - 1, 1));
  const lastMonth = `${previousMonthDate.getUTCFullYear()}-${String(previousMonthDate.getUTCMonth() + 1).padStart(2, "0")}`;

  return withdrawals.filter(({ transfer }) => {
    if (period === "this_month") return transfer.date.startsWith(thisMonth);
    if (period === "last_month") return transfer.date.startsWith(lastMonth);
    return transfer.date.startsWith(`${year}-`);
  });
}

export function createAccountSnapshots(
  accounts: Account[],
  transactions: Transaction[],
  transfers: Transfer[],
  month: string,
  usdToInr: number,
): AccountSnapshot[] {
  return accounts.map((account) => {
    const balance = computeAccountBalance(account, transactions, transfers, usdToInr);
    const monthTransactions = transactions.filter(
      (transaction) => transaction.account_id === account.id && transaction.date.startsWith(month),
    );

    return {
      account,
      balance,
      outstanding: account.type === "credit_card" ? Math.max(0, -balance) : 0,
      monthIncome: monthTransactions
        .filter((transaction) => transaction.type === "income")
        .reduce((total, transaction) => total + toInr(transaction.amount, transaction.currency, usdToInr), 0),
      monthExpenses: monthTransactions
        .filter((transaction) => transaction.type === "expense")
        .reduce((total, transaction) => total + toInr(transaction.amount, transaction.currency, usdToInr), 0),
      monthTransactions: monthTransactions.length,
    };
  });
}

export function computeNetWorth(snapshots: AccountSnapshot[], usdToInr: number): number {
  return snapshots.reduce((total, snapshot) => {
    if (snapshot.account.type === "credit_card") {
      return total - toInr(snapshot.outstanding, snapshot.account.currency, usdToInr);
    }
    return total + toInr(snapshot.balance, snapshot.account.currency, usdToInr);
  }, 0);
}

export function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(
    new Date(Date.UTC(year, monthNumber - 1, 1)),
  );
}

export function buildMonthCashSeries(transactions: Transaction[], month: string, usdToInr: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return [];
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const dayTotals = new Map<number, { incoming: number; outgoing: number }>();

  transactions
    .filter((transaction) => transaction.date.startsWith(month))
    .forEach((transaction) => {
      const day = Number(transaction.date.slice(8, 10));
      const current = dayTotals.get(day) ?? { incoming: 0, outgoing: 0 };
      const amount = toInr(transaction.amount, transaction.currency, usdToInr);
      if (transaction.type === "income") current.incoming += amount;
      if (transaction.type === "expense") current.outgoing += amount;
      dayTotals.set(day, current);
    });

  let incoming = 0;
  let outgoing = 0;
  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = index + 1;
    const totals = dayTotals.get(day);
    incoming += totals?.incoming ?? 0;
    outgoing += totals?.outgoing ?? 0;
    return {
      day: String(day),
      incoming: Math.round(incoming),
      outgoing: Math.round(outgoing),
      net: Math.round(incoming - outgoing),
    };
  });
}

export function buildCategoryMonthlySpend(
  transactions: Transaction[],
  category: string,
  usdToInr: number,
  maximumMonths = 12,
): CategoryMonthlySpend[] {
  const monthlyTotals = new Map<string, { spent: number; transactionCount: number }>();

  transactions
    .filter((transaction) => transaction.category === category && transaction.type === "expense")
    .forEach((transaction) => {
      const month = transaction.date.slice(0, 7);
      const current = monthlyTotals.get(month) ?? { spent: 0, transactionCount: 0 };
      current.spent += toInr(transaction.amount, transaction.currency, usdToInr);
      current.transactionCount += 1;
      monthlyTotals.set(month, current);
    });

  const recordedMonths = Array.from(monthlyTotals.keys()).sort();
  if (recordedMonths.length === 0) return [];

  const firstMonth = recordedMonths[0];
  const lastMonth = recordedMonths[recordedMonths.length - 1];
  const [lastYear, lastMonthNumber] = lastMonth.split("-").map(Number);
  const earliestAllowed = new Date(Date.UTC(lastYear, lastMonthNumber - maximumMonths, 1));
  const earliestAllowedKey = `${earliestAllowed.getUTCFullYear()}-${String(earliestAllowed.getUTCMonth() + 1).padStart(2, "0")}`;
  const startMonth = firstMonth > earliestAllowedKey ? firstMonth : earliestAllowedKey;
  const [startYear, startMonthNumber] = startMonth.split("-").map(Number);
  const cursor = new Date(Date.UTC(startYear, startMonthNumber - 1, 1));
  const end = new Date(Date.UTC(lastYear, lastMonthNumber - 1, 1));
  const result: CategoryMonthlySpend[] = [];

  while (cursor <= end) {
    const month = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
    const totals = monthlyTotals.get(month) ?? { spent: 0, transactionCount: 0 };
    result.push({ month, ...totals });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  return result;
}
