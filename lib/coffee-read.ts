import { publicCoffeeClient } from "@/lib/coffee-access";
import type { CoffeeBean } from "@/lib/coffee-db";

export async function fetchPublicCoffeeBeans(): Promise<CoffeeBean[]> {
  const { data, error } = await publicCoffeeClient()
    .from("coffee_beans")
    .select(`id, name, roaster, country, region, farm, altitude, variety, processing, roast_level,
      purchase_date, timeline_date, purchased_from, price, price_currency, weight, rating_overall,
      rating_espresso, rating_milk, dial_in_difficulty, is_favorite, buy_again, tasting_notes,
      recipe_used, grinder, espresso_machine, image_url, personal_notes, created_at,
      coffee_photos(photo_index)`)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}
