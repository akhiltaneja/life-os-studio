import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";

const allowed = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safeCookie = /^[a-zA-Z0-9._~-]+$/;

type OwnerAccess = { status: 200; token: string; id: string } | { status: 401 | 403 | 503 };

export const studioOwnerSession = cache(async (): Promise<OwnerAccess> => {
  const jar = await cookies();
  const token = jar.get("__Host-studio")?.value;
  if (!token || !safeCookie.test(token)) return { status: 401 };
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return { status: 503 };
  try {
    // The Data API validates the token; RLS only returns the caller's owner row.
    const res = await fetch(new URL("/rest/v1/lifeos_studio_tool_owners?select=owner_id&limit=1", SUPABASE_URL), {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (res.status === 401) return { status: 401 };
    if (res.status === 403) return { status: 403 };
    if (!res.ok) return { status: 503 };
    const [row] = await res.json();
    return allowed.test(row?.owner_id ?? "") ? { status: 200, token, id: row.owner_id } : { status: 403 };
  } catch { return { status: 503 }; }
});

export async function studioOwnerAccess() { return (await studioOwnerSession()).status; }

export async function requireStudioOwner() {
  const session = await studioOwnerSession();
  if (session.status !== 200) throw new Error("Your Studio account cannot edit this collection.");
  return session;
}
