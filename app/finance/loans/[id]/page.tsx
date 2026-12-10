import { getLoanById, getLoanPayments } from "../../loans-actions";
import { studioOwnerAccess } from "@/lib/studio-owner";
import { formatCurrency, formatDate } from "@/lib/utils";
import Link from "next/link";
import { ArrowLeftIconC } from "@/components/ui/Icons";
import { Card } from "@/components/ui/Card";
import { LoanChart } from "@/components/finance/LoanChart";

export default async function LoanDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (await studioOwnerAccess() !== 200) return null;
  const [loanResult, paymentsResult] = await Promise.allSettled([getLoanById(id), getLoanPayments(id)]);
  if (loanResult.status === "rejected" || paymentsResult.status === "rejected") {
    return <p className="text-fg-muted">Loan storage is unavailable. Return to the <Link href="/finance/overview" className="underline">Finance overview</Link>.</p>;
  }
  const loan = loanResult.value;

  if (!loan) {
    return (
      <div className="flex h-screen flex-col items-center justify-center space-y-4">
        <p className="text-fg-muted">Loan not found</p>
        <Link href="/finance/overview" className="text-blue-500 hover:underline">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const payments = paymentsResult.value;

  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const principalPaid = payments.reduce((sum, p) => sum + (p.principal_amount || 0), 0);

  let computedPrincipalPaid = 0;
  let principalLeft = loan.total_amount;

  if (loan.name.toLowerCase().includes("cred")) {
    computedPrincipalPaid = principalPaid > 0 ? principalPaid : (totalPaid * 0.72);
    principalLeft = loan.total_amount - computedPrincipalPaid;
  } else if (loan.interest_rate === 0) {
    computedPrincipalPaid = totalPaid;
    principalLeft = loan.total_amount - computedPrincipalPaid;
  } else {
    computedPrincipalPaid = principalPaid;
    principalLeft = loan.total_amount - computedPrincipalPaid;
  }

  // Prepare chart data
  // We need to order payments chronologically for the chart
  const chronologicalPayments = [...payments].reverse();

  let runningPrincipalRemaining = loan.total_amount;
  let runningTotalPaid = 0;

  const chartData = chronologicalPayments.map(p => {
    // If it's a no cost EMI, just use total amount as principal paid
    let pPaid = p.principal_amount;
    let iPaid = p.interest_amount;

    if (loan.name.toLowerCase().includes("cred")) {
       pPaid = (p.principal_amount || 0) > 0 ? (p.principal_amount || 0) : (p.amount * 0.72);
       iPaid = (p.interest_amount || 0) > 0 ? (p.interest_amount || 0) : (p.amount * 0.28);
    } else if (loan.interest_rate === 0) {
       pPaid = p.amount;
       iPaid = 0;
    } else {
       pPaid = p.principal_amount || 0;
       iPaid = p.interest_amount || 0;
    }

    runningPrincipalRemaining -= pPaid;

    // We want a cumulative sum of the amount paid for the "Total Paid" line
    runningTotalPaid += pPaid + iPaid;

    return {
      date: new Date(p.payment_date).toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      "Total Paid": Math.round(runningTotalPaid),
      "Remaining Balance": Math.round(Math.max(0, runningPrincipalRemaining))
    };
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <Link href="/finance/overview" className="rounded-full p-2 hover:bg-bg-secondary/50 transition-colors">
          <ArrowLeftIconC className="h-5 w-5 text-fg-muted hover:text-fg" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-fg">{loan.name}</h1>
          <p className="text-sm text-fg-muted">powered by {loan.provider}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm text-fg-muted">Amount Borrowed</p>
          <p className="mt-1 text-2xl font-bold text-fg">{formatCurrency(loan.total_amount, "INR")}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-fg-muted">EMI Amount</p>
          <p className="mt-1 text-2xl font-bold text-fg">{formatCurrency(loan.emi_amount, "INR")}</p>
          <p className="text-xs text-fg-muted">Due on {loan.due_day_of_month}th</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-fg-muted">Principal Left</p>
          <p className="mt-1 text-2xl font-bold text-fg">{formatCurrency(principalLeft, "INR")}</p>
          <p className="text-xs text-green-500">{(computedPrincipalPaid / loan.total_amount * 100).toFixed(0)}% paid</p>
        </Card>
      </div>

      <Card>
        <div className="border-b border-border p-4">
          <h2 className="font-semibold text-fg">Loan Details</h2>
        </div>
        <div className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-fg-muted">Start Date</p>
            <p className="text-sm font-medium text-fg">{formatDate(loan.start_date)}</p>
          </div>
          <div>
            <p className="text-xs text-fg-muted">End Date</p>
            <p className="text-sm font-medium text-fg">{formatDate(loan.end_date)}</p>
          </div>
          <div>
            <p className="text-xs text-fg-muted">Interest Rate</p>
            <p className="text-sm font-medium text-fg">{loan.interest_rate}% p.a.</p>
          </div>
          <div>
            <p className="text-xs text-fg-muted">Tenure</p>
            <p className="text-sm font-medium text-fg">{loan.tenure_months} Months</p>
          </div>
        </div>
      </Card>

      {/* Highly Detailed Chart Section */}
      <Card>
        <div className="border-b border-border p-4 flex justify-between items-center">
          <h2 className="font-semibold text-fg">Amortization & Payment Progress</h2>
        </div>
        <div className="p-6 h-[300px] w-full">
          <LoanChart data={chartData} />
        </div>
      </Card>

      <Card>
        <div className="border-b border-border p-4">
          <h2 className="font-semibold text-fg">Payment History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left text-xs text-fg-muted">
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium text-right">Amount Paid</th>
                <th className="px-4 py-3 font-medium text-right">Principal</th>
                <th className="px-4 py-3 font-medium text-right">Interest</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-border-light hover:bg-bg-secondary/50 transition-colors">
                  <td className="px-4 py-3 text-sm text-fg">{formatDate(p.payment_date)}</td>
                  <td className="px-4 py-3 text-right text-sm font-semibold text-fg">
                    {formatCurrency(p.amount, "INR")}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-fg-muted">
                    {p.principal_amount ? formatCurrency(p.principal_amount, "INR") : "-"}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-fg-muted">
                    {p.interest_amount !== null ? formatCurrency(p.interest_amount, "INR") : "-"}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.status === 'paid' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-orange-500/10 text-orange-500'}`}>
                      {p.status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-fg-muted">
                    No payments recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
