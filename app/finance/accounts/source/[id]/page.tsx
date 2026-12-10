import { AccountsWorkspace } from "@/components/finance/AccountsWorkspace";

export default async function AccountSourcePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountsWorkspace profileId={id} />;
}
