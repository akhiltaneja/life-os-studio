export interface CoffeeBean {
  id: string;
  name: string;
  roaster: string;
  country: string | null;
  region: string | null;
  farm: string | null;
  altitude: string | null;
  variety: string | null;
  processing: string | null;
  roast_level: string | null;
  purchase_date: string | null;
  timeline_date?: string | null;
  purchased_from: string | null;
  price: number | null;
  price_currency?: string | null;
  weight: number | null;
  rating_overall: number | null;
  rating_espresso: number | null;
  rating_milk: number | null;
  dial_in_difficulty: string | null;
  is_favorite: boolean;
  buy_again: boolean;
  tasting_notes: string[];
  recipe_used?: string | null;
  grinder?: string | null;
  espresso_machine?: string | null;
  image_url: string | null;
  coffee_photos?: { photo_index: number }[];
  personal_notes?: string | null;
  created_at: string;
}

export function coffeePhotoUrls(bean: CoffeeBean): string[] {
  const photos = [...(bean.coffee_photos ?? [])].sort((a, b) => a.photo_index - b.photo_index).map(({ photo_index }) =>
    "/coffee/photos/" + encodeURIComponent(bean.id) + "/" + photo_index
  );
  return bean.image_url ? [...photos, bean.image_url] : photos;
}

export function coffeePriceLabel(bean: CoffeeBean): string {
  if (bean.price == null) return "";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: bean.price_currency || "USD" }).format(bean.price);
}

export function coffeeTimelineDate(bean: CoffeeBean): string | null {
  return bean.timeline_date ?? bean.purchase_date;
}
