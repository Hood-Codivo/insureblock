import { randomUUID } from "node:crypto";

import type { Store } from "../repositories/store.js";
import { PricingService } from "./pricing-service.js";
import type { CreatePolicyInput } from "../types/shieldfi.js";
import type { Env } from "../config/env.js";
import { TreasuryService } from "./treasury-service.js";

export class PolicyService {
  constructor(
    private readonly env: Env,
    private readonly store: Store,
    private readonly pricingService: PricingService,
    private readonly treasuryService: TreasuryService,
  ) {}

  async listPolicies(wallet?: string) {
    return this.store.listPolicies(wallet);
  }

  async createPolicy(input: CreatePolicyInput) {
    if (!input.signature) {
      throw new Error(
        "A confirmed treasury payment signature is required before creating a policy.",
      );
    }

    const quote = input.quote;
    this.pricingService.validate(quote);

    const policy = await this.store.createPolicy({
      id: input.policyId ?? `POL-${randomUUID().slice(0, 5).toUpperCase()}`,
      wallet: input.wallet,
      tradeId: input.tradeId,
      token: quote.token,
      protectedAmount: quote.amount,
      entryPrice: quote.currentPrice,
      triggerPrice: quote.triggerPrice,
      durationHours: quote.durationHours,
      expiryTimestamp: new Date(
        Date.now() + quote.durationHours * 60 * 60 * 1000
      ).toISOString(),
      premiumPaid: quote.premium,
      payoutAmount: quote.maxPayout,
      status: "active",
      liveMarketPrice: quote.currentPrice,
      claimed: false,
      createdAt: new Date().toISOString(),
      transactionSignature: input.signature
    });

    const protocolRevenueAmount = Number(
      (quote.premium * (this.env.PROTOCOL_PREMIUM_SHARE_BPS / 10_000)).toFixed(6)
    );
    await this.treasuryService.recordPremiumRevenue({
      totalPremiumAmount: quote.premium,
      reserveRevenueAmount: Number((quote.premium - protocolRevenueAmount).toFixed(6)),
      protocolRevenueAmount
    });

    if (input.tradeId) {
      await this.store.updateTrade(input.tradeId, {
        policyId: policy.id,
      });
    }

    await this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "purchase",
      token: quote.token,
      amount: quote.premium,
      status: "confirmed",
      signature: input.signature,
      timestamp: new Date().toISOString(),
      description: `Purchased ${quote.durationHours}h protection for ${quote.amount} ${quote.token} at a ${quote.downsidePercent}% threshold`,
      wallet: input.wallet
    });

    return policy;
  }

  async updateMarketPrice(policyId: string, liveMarketPrice: number) {
    return this.store.updatePolicy(policyId, { liveMarketPrice });
  }

  async findPolicy(id: string) {
    return this.store.findPolicy(id);
  }
}
