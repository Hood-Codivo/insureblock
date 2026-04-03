import { logger } from "../lib/logger.js";
import { ClaimEngineService } from "./claim-engine-service.js";

export class MonitoringService {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly claimEngine: ClaimEngineService,
    private readonly intervalMs: number
  ) {}

  start() {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(async () => {
      const settled = await this.claimEngine.settleExpiredPolicies();
      if (settled.length > 0) {
        logger.info({ settledCount: settled.length }, "Processed expired policies");
      }
    }, this.intervalMs);
  }

  async triggerManualSweep() {
    return this.claimEngine.settleExpiredPolicies();
  }

  async handleQuickNodeWebhook(payload: unknown) {
    logger.info({ payload }, "QuickNode webhook received");
    return this.triggerManualSweep();
  }
}
