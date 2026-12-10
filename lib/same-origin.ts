export function sameOrigin(request: Request) {
  const value = request.headers.get("origin");
  if (!value) return false;
  try {
    const origin = new URL(value);
    if (origin.origin !== value || origin.host !== request.headers.get("host")) return false;
    return origin.protocol === "https:" ||
      (origin.protocol === "http:" && !process.env.VERCEL && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname));
  } catch { return false; }
}
