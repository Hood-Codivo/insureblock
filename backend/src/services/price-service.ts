import type { Env } from "../config/env.js";
import { logger } from "../lib/logger.js";

export class PriceService {
  private hasWarnedLivePriceFailure = false;

  constructor(private readonly env: Env) {}

  private warnLivePriceFailure(reason: string, error?: unknown) {
    if (this.hasWarnedLivePriceFailure) {
      return;
    }

    this.hasWarnedLivePriceFailure = true;
    logger.warn(
      {
        reason,
        err: error
      },
      "Live SOL price is unavailable from Pyth"
    );
  }

  async getSpotPrice(token: string) {
    if (token === "USDC") {
      return 1;
    }

    if (token !== "SOL") {
      throw new Error(`Unsupported token price feed: ${token}`);
    }

    return this.getSolPrice();
  }

  async getSolPrice() {
    if (!this.env.PYTH_SOL_PRICE_FEED_ID) {
      throw new Error("Missing PYTH_SOL_PRICE_FEED_ID for live SOL pricing.");
    }

    const latestUrl = new URL(
      "/v2/updates/price/latest",
      this.env.PYTH_HERMES_URL
    );
    latestUrl.searchParams.append("ids[]", this.env.PYTH_SOL_PRICE_FEED_ID);
    let latestError: unknown;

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
    } catch (error) {
      latestError = error;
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
        throw new Error(`Pyth legacy endpoint returned ${response.status}`);
      }

      const payload = (await response.json()) as Array<{
        price?: { price: string; expo: number };
      }>;
      const parsed = payload[0]?.price;
      if (!parsed) {
        throw new Error("Pyth legacy response did not contain a SOL price.");
      }

      return Number(parsed.price) * 10 ** parsed.expo;
    } catch (error) {
      this.warnLivePriceFailure(
        "Failed to fetch live SOL price from Pyth",
        latestError ?? error,
      );
      throw error instanceof Error
        ? error
        : new Error("Failed to fetch live SOL price from Pyth.");
    }
  }
}
