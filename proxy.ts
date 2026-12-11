import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { toolsConnection } from "./lib/tools-data";

export async function proxy(request: NextRequest) {
  if (!request.cookies.getAll().some(c => c.name.startsWith("sb-"))) return NextResponse.next();
  const { url, key } = toolsConnection();
  let response = NextResponse.next({ request });
  const auth = createServerClient(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes) {
        for (const {name, value} of changes) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const {name, value, options} of changes) response.cookies.set(name, value, options);
        response.headers.set("Cache-Control", "private, no-store");
      }
    }
  });
  await auth.auth.getClaims();
  return response;
}
export const config = { matcher: ["/", "/login"] };
