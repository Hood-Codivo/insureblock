import type { Env } from "../config/env.js";

export class PriceService {
  private readonly fallbackPrice = 174.62;

  constructor(private readonly env: Env) {}

  async getSpotPrice(token: string) {
    if (token !== "SOL") {
      return this.fallbackPrice;
    }

    return this.getSolPrice();
  }

  async getSolPrice() {
    if (!this.env.PYTH_SOL_PRICE_FEED_ID) {
      return this.fallbackPrice;
    }

    const latestUrl = new URL(
      "/v2/updates/price/latest",
      this.env.PYTH_HERMES_URL
    );
    latestUrl.searchParams.append("ids[]", this.env.PYTH_SOL_PRICE_FEED_ID);

    try {
      const latest = await fetch(latestUrl);
      if (latest.ok) {
        const payload = (await latest.json()) as {
          parsed?: Array<{ price?: { price: string; expo: number } }>;
        };

        const parsed = payload.parsed?.[0]?.price;
        if (parsed) {
          return Number(parsed.price) * 10 ** parsed.expo;
        }
      }
    } catch {
      // Fall through to the legacy endpoint.
    }

    try {
      const legacyUrl = new URL(
        "/api/latest_price_feeds",
        this.env.PYTH_HERMES_URL
      );
      legacyUrl.searchParams.append("ids[]", this.env.PYTH_SOL_PRICE_FEED_ID);

      const response = await fetch(legacyUrl);
      if (!response.ok) {
        return this.fallbackPrice;
      }

      const payload = (await response.json()) as Array<{
        price?: { price: string; expo: number };
      }>;
      const parsed = payload[0]?.price;
      if (!parsed) {
        return this.fallbackPrice;
      }

      return Number(parsed.price) * 10 ** parsed.expo;
    } catch {
      return this.fallbackPrice;
    }
  }
}

