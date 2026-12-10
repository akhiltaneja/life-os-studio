let cachedRate: { rate: number; fetchedAt: number } | null = null;
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

export async function getUsdToInrRate(): Promise<number> {
  if (cachedRate && Date.now() - cachedRate.fetchedAt < CACHE_TTL) {
    return cachedRate.rate;
  }

  try {
    const res = await fetch(
      "https://open.er-api.com/v6/latest/USD"
    );
    const data = await res.json();
    const rate = data.rates?.INR;
    if (typeof rate === "number") {
      cachedRate = { rate, fetchedAt: Date.now() };
      return rate;
    }
  } catch {
    // fall through to fallback
  }

  // Fallback rate if API is down
  return cachedRate?.rate ?? 85;
}
