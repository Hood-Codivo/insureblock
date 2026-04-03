import { z } from "zod";

import { PriceService } from "./price-service.js";
import type { PricingQuote, PricingQuoteRequest } from "../types/shieldfi.js";

const quoteSchema = z.object({
  token: z.string().min(2),
  amount: z.coerce.number().positive(),
  durationHours: z.coerce.number().positive(),
  downsidePercent: z.coerce.number().min(10).max(50)
});

export class PricingService {
  constructor(private readonly priceService: PriceService) {}

  validate(input: PricingQuoteRequest) {
    return quoteSchema.parse(input);
  }

  async quote(rawInput: PricingQuoteRequest): Promise<PricingQuote> {
    const input = this.validate(rawInput);
    const currentPrice = await this.priceService.getSpotPrice(input.token);
    const durationMultiplier = Number((1 + input.durationHours / 96).toFixed(2));
    const volatilityMultiplier = input.token === "SOL" ? 1.12 : 1.32;
    const riskFactor = Number((0.02 * volatilityMultiplier).toFixed(4));
    const premium = Number(
      (input.amount * riskFactor * durationMultiplier * (input.downsidePercent / 25)).toFixed(3)
    );
    const triggerPrice = Number(
      (currentPrice * (1 - input.downsidePercent / 100)).toFixed(2)
    );
    const maxPayout = Number(
      (input.amount * (input.downsidePercent / 100) * 1.4).toFixed(3)
    );

    return {
      ...input,
      currentPrice,
      triggerPrice,
      premium,
      maxPayout,
      riskFactor,
      durationMultiplier,
      volatilityMultiplier
    };
  }
}

