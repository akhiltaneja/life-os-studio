import { AddExpenseModal } from "@/components/AddExpenseModal";
import { StudioFinanceShell } from "@/components/finance/StudioFinanceShell";
import { studioOwnerAccess } from "@/lib/studio-owner";

export default async function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const status = await studioOwnerAccess();
  if (status !== 200) return (
    <StudioFinanceShell>
      <h1>Finance</h1>
      <p className="mt-2 text-fg-muted">{status === 401 ? "Open Studio and sign in to view your finances." : status === 403 ? "This finance workspace is not linked to your account." : "Finance storage is not configured on this deployment."}</p>
      <a className="mt-4 inline-block underline" href="/" target="_top">Back to Studio</a>
    </StudioFinanceShell>
  );
  return (
    <StudioFinanceShell>
      {children}
      <AddExpenseModal />
    </StudioFinanceShell>
  );
}
