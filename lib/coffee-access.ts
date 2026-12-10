import "server-only";
import { studioOwnerSession } from "@/lib/studio-owner";
import { toolsClient } from "@/lib/tools-data";

// A header-free client: public access can only use the SELECT policies.
export function publicCoffeeClient() {
  return toolsClient();
}

export async function coffeeSession() {
  const session = await studioOwnerSession();
  return session.status === 200 ? toolsClient(session.token) : null;
}
