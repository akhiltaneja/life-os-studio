import { redirect } from "next/navigation";
import { coffeeSession, journalClient } from "@/lib/coffee-access";

async function login(data: FormData) {
  "use server";
  const client = await journalClient(true);
  const { error } = await client.auth.signInWithPassword({
    email: String(data.get("email")).trim(), password: String(data.get("password"))
  });
  if (error) redirect("/login?error=1");
  if (!await coffeeSession(client)) {
    await client.auth.signOut({scope:"local"});
    redirect("/login?error=1");
  }
  redirect("/");
}

export default async function Login({searchParams}: {searchParams: Promise<{error?: string}>}) {
  const {error} = await searchParams;
  return <main className="mx-auto max-w-md px-6 py-24">
    <a href="/" className="text-sm text-fg-muted">← Coffee journal</a>
    <h1 className="mt-8 mb-6 text-3xl font-semibold">Owner sign in</h1>
    <form action={login} className="grid gap-5">
      <label>Email<input className="mt-2 block w-full rounded-lg border p-3" name="email" autoComplete="username" type="email" required/></label>
      <label>Password<input className="mt-2 block w-full rounded-lg border p-3" name="password" autoComplete="current-password" type="password" required/></label>
      {error && <p role="alert">Couldn’t verify the journal owner. Check your sign-in details.</p>}
      <button className="rounded-full bg-primary p-3 text-primary-foreground">Sign in</button>
    </form>
  </main>;
}
