"use server";

import { revalidatePath } from "next/cache";
import { coffeeSession } from "@/lib/coffee-access";
import type { CoffeeBean } from "@/lib/coffee-db";

type CoffeeInput = Omit<CoffeeBean, "id" | "created_at" | "coffee_photos">;

export async function createCoffeeBean(input: CoffeeInput): Promise<CoffeeBean> {
  const supabase = await coffeeSession();
  if (!supabase) throw new Error("Your Studio account cannot save coffee entries.");
  const name = input.name.trim();
  const roaster = input.roaster.trim();
  if (!name || !roaster) throw new Error("Name and roaster are required.");

  const { data, error } = await supabase.from("coffee_beans")
    .insert({ ...input, name, roaster, id: "coffee-chat-" + crypto.randomUUID(), owner_id: null })
    .select()
    .single();
  if (error) throw error;
  revalidatePath("/coffee");
  return data;
}

export async function editCoffeeBean(id: string, input: Partial<CoffeeInput>): Promise<CoffeeBean | null> {
  const supabase = await coffeeSession();
  if (!supabase) throw new Error("Your Studio account cannot edit coffee entries.");
  const { data, error } = await supabase.from("coffee_beans")
    .update(input)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) throw error;
  revalidatePath("/coffee");
  return data;
}

export async function removeCoffeeBean(id: string) {
  const supabase = await coffeeSession();
  if (!supabase) throw new Error("Your Studio account cannot remove coffee entries.");
  const { error } = await supabase.from("coffee_beans").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/coffee");
}
