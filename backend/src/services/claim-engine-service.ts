import { randomUUID } from "node:crypto";

import type { Store } from "../repositories/store.js";
import { PriceService } from "./price-service.js";
import { TreasuryService } from "./treasury-service.js";

export class ClaimEngineService {
  constructor(
    private readonly store: Store,
    private readonly priceService: PriceService,
    private readonly treasuryService: TreasuryService
  ) {}

  async settlePolicy(id: string) {
    const policy = await this.store.findPolicy(id);
    if (!policy || policy.claimed) {
      return null;
    }

    const price = await this.priceService.getSpotPrice(policy.token);
    const isTriggered = price <= policy.triggerPrice;

    const updated = await this.store.updatePolicy(id, {
      liveMarketPrice: price,
      claimed: isTriggered,
      status: isTriggered ? "claimed" : "settled"
    });

    if (isTriggered) {
      await this.treasuryService.recordClaimPayout(
        policy.wallet,
        policy.payoutAmount,
        `claim-${randomUUID().slice(0, 8)}`
      );
    }

    return updated;
  }

  async settleExpiredPolicies() {
    const expired = await this.store.getExpiringPolicies(new Date());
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
