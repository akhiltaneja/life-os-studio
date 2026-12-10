import { CoffeeDashboard } from "@/components/coffee/CoffeeDashboard";
import { StudioFinanceShell } from "@/components/finance/StudioFinanceShell";
import { coffeeSession } from "@/lib/coffee-access";
import { fetchPublicCoffeeBeans } from "@/lib/coffee-read";

export const metadata = {
  title: "Coffee Collection | LifeOS",
};

export default async function CoffeePage() {
  const [coffee, edit] = await Promise.allSettled([fetchPublicCoffeeBeans(), coffeeSession()]);
  if (coffee.status === "rejected") return <StudioFinanceShell><h1>Coffee tracker</h1><p className="mt-2 text-fg-muted">Coffee storage could not be reached.</p></StudioFinanceShell>;

  return (
    <StudioFinanceShell>
      <div className="mx-auto max-w-7xl pb-12">
        <CoffeeDashboard initialBeans={coffee.value} canEdit={edit.status === "fulfilled" && !!edit.value} lockControl={null} />
      </div>
    </StudioFinanceShell>
  );
}
