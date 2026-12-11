import { CoffeeDashboard } from "@/components/coffee/CoffeeDashboard";
import { coffeeSession, journalClient } from "@/lib/coffee-access";
import { fetchPublicCoffeeBeans } from "@/lib/coffee-read";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function signOut() {
  "use server";
  const client = await journalClient(true);
  await client.auth.signOut({ scope: "local" });
  redirect("/");
}

export default async function Journal() {
  const [coffee, owner] = await Promise.allSettled([fetchPublicCoffeeBeans(), coffeeSession()]);
  const canEdit = owner.status === "fulfilled" && !!owner.value;
  return <main className="mx-auto max-w-7xl px-5 py-10 sm:px-10">
    {coffee.status === "fulfilled" ?
      <CoffeeDashboard initialBeans={coffee.value} canEdit={canEdit} lockControl={
        canEdit ? <form action={signOut}><button className="text-sm text-fg-muted underline">Sign out</button></form>
          : <a href="/login" className="text-sm text-fg-muted hover:underline">Owner sign in</a>
      } /> : <section><h1>Coffee journal</h1><p role="alert">The collection couldn’t load. <a className="underline" href="/">Try again</a></p></section>}
  </main>;
}
