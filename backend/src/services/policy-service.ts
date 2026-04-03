import { randomUUID } from "node:crypto";

import { MemoryStore } from "../repositories/memory-store.js";
import { PricingService } from "./pricing-service.js";
import type { CreatePolicyInput } from "../types/shieldfi.js";

export class PolicyService {
  constructor(
    private readonly store: MemoryStore,
    private readonly pricingService: PricingService
  ) {}

  listPolicies(wallet?: string) {
    return this.store.getPolicies(wallet);
  }

  async createPolicy(input: CreatePolicyInput) {
    const quote = await this.pricingService.quote(input.quote);

    const policy = this.store.createPolicy({
      id: `POL-${randomUUID().slice(0, 5).toUpperCase()}`,
      wallet: input.wallet,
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

    const vault = this.store.getVault();
    this.store.updateVault({
      premiumRevenue: vault.premiumRevenue + quote.premium,
      totalTreasuryBalance: vault.totalTreasuryBalance + quote.premium,
      availablePayoutLiquidity: vault.availablePayoutLiquidity + quote.premium
    });

    this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "purchase",
      token: quote.token,
      amount: quote.premium,
      status: "confirmed",
      signature: input.signature ?? "pending-signature",
      timestamp: new Date().toISOString(),
      description: `Purchased ${quote.durationHours}h protection for ${quote.amount} ${quote.token} at a ${quote.downsidePercent}% threshold`,
      wallet: input.wallet
    });

    return policy;
  }

  updateMarketPrice(policyId: string, liveMarketPrice: number) {
    return this.store.updatePolicy(policyId, { liveMarketPrice });
  }

  findPolicy(id: string) {
    return this.store.findPolicy(id);
  }
}

