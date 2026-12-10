import { NextRequest } from "next/server";
import { studioOwnerSession } from "@/lib/studio-owner";
import { toolsConnection } from "@/lib/tools-data";
import { financeRequestPolicy } from "@/lib/finance-gateway.mjs";
import { sameOrigin } from "@/lib/same-origin";

const headersAllowed = ["accept", "content-type", "prefer", "range", "range-unit", "x-upsert", "cache-control"];
const noStore = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const maxBody = 3 * 1024 * 1024;

async function handle(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const [svc] = path;
  const method = request.method;
  const reads = method === "GET" || method === "HEAD";
  const query = request.nextUrl.searchParams;
  const policy = financeRequestPolicy(method, path, query);
  if (policy !== 200) return new Response(null, { status: policy, headers: noStore });
  if (!reads && !sameOrigin(request)) return new Response(null, { status: 403, headers: noStore });
  const session = await studioOwnerSession();
  if (session.status !== 200) return Response.json({ message: "Open Finance from your Studio account." }, {
    status: session.status, headers: { ...noStore, ...(session.status === 401 && request.cookies.has("__Host-studio-refresh") ? { "X-Studio-Can-Renew": "1" } : {}) },
  });
  try {
    const { url, key } = toolsConnection();
    const headers = new Headers({ apikey: key, Authorization: "Bearer " + session.token });
    for (const header of headersAllowed) {
      const value = request.headers.get(header);
      if (value) headers.set(header, value);
    }
    const body = reads ? undefined : await request.arrayBuffer();
    if (body && body.byteLength > maxBody) return new Response(null, { status: 413, headers: noStore });
    const destination = new URL("/" + path.map(encodeURIComponent).join("/"), url);
    destination.search = query.toString();
    const result = await fetch(destination, { method, headers, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000) });
    const output = new Headers({ ...noStore, "X-Content-Type-Options": "nosniff" });
    for (const name of ["content-type", "content-range", "range-unit", "preference-applied"]) {
      const value = result.headers.get(name);
      if (value) output.set(name, value);
    }
    if (svc === "storage" && reads && result.ok && !/^image\/(png|jpeg|webp|gif|x-icon|vnd.microsoft.icon)$/i.test(output.get("content-type") ?? ""))
      return new Response(null, { status: 404, headers: noStore });
    if (result.status === 401 || result.status === 403)
      return Response.json({ message: "Finance database permissions are not configured." }, { status: 502, headers: noStore });
    return new Response(result.body, { status: result.status, headers: output });
  } catch { return Response.json({ message: "Finance storage is unavailable." }, { status: 502, headers: noStore }); }
}

export { handle as GET, handle as HEAD, handle as POST, handle as PATCH, handle as DELETE };
