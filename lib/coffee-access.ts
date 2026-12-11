import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { toolsClient, toolsConnection } from "./tools-data";

export const publicCoffeeClient = () => toolsClient();

export async function journalClient(writable = false) {
  const jar = await cookies();
  const { url, key } = toolsConnection();
  return createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: changes => {
        if (writable) for (const { name, value, options } of changes) jar.set(name, value, options);
      },
    },
  });
}

export async function coffeeSession(client?: Awaited<ReturnType<typeof journalClient>>) {
  const db = client ?? await journalClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from("lifeos_studio_tool_owners")
    .select("owner_id").eq("owner_id", user.id).maybeSingle();
  return data?.owner_id === user.id ? db : null;
}
