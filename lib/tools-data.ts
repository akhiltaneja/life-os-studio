import "server-only";
import { createClient } from "@supabase/supabase-js";

export function toolsConnection() {
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const base = process.env.SUPABASE_URL;
  if (!base || !key) throw new Error("Studio tools storage is not configured.");
  const url = new URL(base);
  if (url.protocol !== "https:" || !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname) || url.origin !== base.replace(/\/$/, ""))
    throw new Error("Invalid Studio tools database.");
  return { url: url.origin, key };
}

export function toolsClient(token?: string) {
  const connection = toolsConnection();
  return createClient(connection.url, connection.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: token ? { Authorization: "Bearer " + token } : undefined, fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
