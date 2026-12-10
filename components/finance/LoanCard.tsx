"use client";

import { useState, useEffect } from "react";
import { Card } from "@/components/ui/Card";
import { formatCurrency, formatDate } from "@/lib/utils";
import { FinanceLoan, FinanceLoanPayment, getLoanPayments } from "@/app/finance/loans-actions";
import Link from "next/link";
import { getAccounts } from "@/lib/supabase"; // To log to Supabase

export function LoanCard({ loan }: { loan: FinanceLoan }) {
  const [payments, setPayments] = useState<FinanceLoanPayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoanPayments(loan.id)
      .then((data) => {
        setPayments(data);
        setLoading(false);
      })
      .catch(console.error);
  }, [loan.id]);

  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const principalPaid = payments.reduce((sum, p) => sum + (p.principal_amount || 0), 0);

  let computedProgress = 0;
  let computedPrincipalPaid = 0;
  let principalLeft = loan.total_amount;

  if (loan.name.toLowerCase().includes("cred")) {
    computedPrincipalPaid = principalPaid > 0 ? principalPaid : (totalPaid * 0.72);
    principalLeft = loan.total_amount - computedPrincipalPaid;
    computedProgress = Math.min(100, Math.round((computedPrincipalPaid / loan.total_amount) * 100));
  } else if (loan.interest_rate === 0) {
    computedPrincipalPaid = totalPaid;
    principalLeft = loan.total_amount - computedPrincipalPaid;
    computedProgress = Math.min(100, Math.round((computedPrincipalPaid / loan.total_amount) * 100));
  } else {
    computedPrincipalPaid = principalPaid;
    principalLeft = loan.total_amount - computedPrincipalPaid;
    computedProgress = Math.min(100, Math.round((computedPrincipalPaid / loan.total_amount) * 100));
  }

  if (loading) {
    return <div className="h-32 w-full animate-pulse rounded-lg bg-bg-secondary/50" />;
  }

  return (
    <Card className="flex flex-col border border-border-light bg-[#121212] p-4 text-white shadow-lg overflow-hidden relative transition-transform hover:scale-[1.02]">
      <Link href={`/finance/loans/${loan.id}`} className="block flex-1 cursor-pointer">
        {/* Cred-style aesthetic */}
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-lg font-bold">{formatCurrency(loan.total_amount, "INR")}</p>
            <p className="text-[10px] text-neutral-400">loan amount</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold">{formatCurrency(loan.emi_amount, "INR")}</p>
            <p className="text-[10px] text-neutral-400">EMI amount</p>
          </div>
        </div>

        <div className="mb-4 flex items-center gap-2 text-[10px] text-neutral-500">
          powered by <span className="font-semibold text-white">{loan.provider}</span>
        </div>

        {/* Progress Bar Area */}
        <div className="rounded-xl bg-[#1c1c1c] p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-end gap-1.5">
              <span className="text-2xl font-bold text-emerald-400">{computedProgress}%</span>
              <span className="mb-1 text-[10px] text-neutral-400 leading-tight">paid<br/>till date</span>
            </div>
            <span className="text-[10px] font-semibold tracking-wider text-emerald-400">ON TRACK</span>
          </div>

          <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-neutral-800">
            <div
              className="h-full bg-emerald-400 transition-all duration-500"
              style={{ width: `${computedProgress}%` }}
            />
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between text-neutral-400">
              <span>amount paid</span>
              <span className="font-medium text-white">{formatCurrency(totalPaid, "INR")}</span>
            </div>
            <div className="flex justify-between text-neutral-400">
              <span>principal left</span>
              <span className="font-medium text-white">{formatCurrency(principalLeft, "INR")}</span>
            </div>
          </div>
        </div>
      </Link>
    </Card>
  );
}
