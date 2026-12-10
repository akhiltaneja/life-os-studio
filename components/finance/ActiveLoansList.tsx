"use client";

import { useEffect, useState } from "react";
import { FinanceLoan, getActiveLoans } from "@/app/finance/loans-actions";
import { LoanCard } from "./LoanCard";

export function ActiveLoansList() {
  const [loans, setLoans] = useState<FinanceLoan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getActiveLoans()
      .then(setLoans)
      .catch(() => setLoans([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mt-8">
        <p className="mb-4 text-sm font-semibold text-fg">Active Loans & EMIs</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 w-full animate-pulse rounded-xl bg-bg-secondary/50" />
          ))}
        </div>
      </div>
    );
  }

  if (loans.length === 0) return null;

  return (
    <div className="mt-8 space-y-4">
      <div>
        <p className="text-sm font-semibold text-fg">Active Loans & EMIs</p>
        <p className="text-xs text-fg-muted">Manage your active credit lines and EMIs</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loans.map((loan) => (
          <LoanCard key={loan.id} loan={loan} />
        ))}
      </div>
    </div>
  );
}
