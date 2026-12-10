import { NextRequest } from "next/server";
import { coffeeSession, publicCoffeeClient } from "@/lib/coffee-access";
import { sameOrigin } from "@/lib/same-origin";

type RouteContext = { params: Promise<{ path: string[] }> };

function photoLocation(path: string[]) {
  const [id, index] = path;
  if (path.length !== 2 || !/^coffee-chat-[a-f0-9-]{24,36}$/.test(id) || !/^[1-5]$/.test(index)) return null;
  return { id, index: Number(index) };
}

export async function GET(_request: Request, { params }: RouteContext) {
  const location = photoLocation((await params).path);
  if (!location) return new Response(null, { status: 404 });
  const supabase = publicCoffeeClient();

  const { data, error } = await supabase.from("coffee_photos")
    .select("mime_type, image_bytes")
    .eq("coffee_bean_id", location.id)
    .eq("photo_index", location.index)
    .maybeSingle();
  if (error) return new Response(null, { status: 502 });
  if (!data || !["image/jpeg", "image/png"].includes(data.mime_type) || !data.image_bytes.startsWith("\\x")) {
    return new Response(null, { status: 404 });
  }

  return new Response(new Uint8Array(Buffer.from(data.image_bytes.slice(2), "hex")), {
    headers: { "Content-Type": data.mime_type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const location = photoLocation((await params).path);
  const supabase = await coffeeSession();
  if (!supabase || !location) return new Response(null, { status: 404 });

  const file = (await request.formData()).get("photo");
  if (!(file instanceof File) || file.size < 4 || file.size > 3 * 1024 * 1024) {
    return new Response(null, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const jpeg = bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (!jpeg && !png) return new Response(null, { status: 415 });

  const { error } = await supabase.from("coffee_photos").insert({
    coffee_bean_id: location.id,
    photo_index: location.index,
    image_bytes: "\\x" + bytes.toString("hex"),
    mime_type: jpeg ? "image/jpeg" : "image/png",
  });
  if (error) return new Response(null, { status: 502 });
  return new Response(null, { status: 201 });
}
