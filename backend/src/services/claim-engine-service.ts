import { randomUUID } from "node:crypto";

import { MemoryStore } from "../repositories/memory-store.js";
import { PriceService } from "./price-service.js";
import { TreasuryService } from "./treasury-service.js";

export class ClaimEngineService {
  constructor(
    private readonly store: MemoryStore,
    private readonly priceService: PriceService,
    private readonly treasuryService: TreasuryService
  ) {}

  async settlePolicy(id: string) {
    const policy = this.store.findPolicy(id);
    if (!policy || policy.claimed) {
      return null;
    }

    const price = await this.priceService.getSpotPrice(policy.token);
    const isTriggered = price <= policy.triggerPrice;

    const updated = this.store.updatePolicy(id, {
      liveMarketPrice: price,
      claimed: isTriggered,
      status: isTriggered ? "claimed" : "settled"
    });

    if (isTriggered) {
      this.treasuryService.recordClaimPayout(
        policy.wallet,
        policy.payoutAmount,
        `claim-${randomUUID().slice(0, 8)}`
      );
    }

    return updated;
  }

  async settleExpiredPolicies() {
    const expired = this.store.getExpiringPolicies(new Date());
    const settled = [];

    for (const policy of expired) {
      const next = await this.settlePolicy(policy.id);
      if (next) {
        settled.push(next);
      }
    }

    return settled;
  }
}

