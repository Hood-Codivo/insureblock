import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { MemoryStore } from "./repositories/memory-store.js";
import { createApp } from "./app.js";
import { ClaimEngineService } from "./services/claim-engine-service.js";
import { KaminoService } from "./services/kamino-service.js";
import { MonitoringService } from "./services/monitoring-service.js";
import { PolicyService } from "./services/policy-service.js";
import { PriceService } from "./services/price-service.js";
import { PricingService } from "./services/pricing-service.js";
import { QuickNodeClient } from "./services/quicknode-client.js";
import { TransactionService } from "./services/transaction-service.js";
import { TreasuryService } from "./services/treasury-service.js";

const store = new MemoryStore();
const quicknode = new QuickNodeClient(env);
const priceService = new PriceService(env);
const pricingService = new PricingService(priceService);
const policyService = new PolicyService(store, pricingService);
const kaminoService = new KaminoService(env);
const treasuryService = new TreasuryService(env, store, quicknode, kaminoService);
const transactionService = new TransactionService(store, quicknode);
const claimEngine = new ClaimEngineService(store, priceService, treasuryService);
const monitoringService = new MonitoringService(
  claimEngine,
  env.POLICY_MONITOR_INTERVAL_MS
);

if (env.ENABLE_POLICY_MONITOR) {
  monitoringService.start();
}

const app = createApp({
  claimEngine,
  monitoringService,
  policyService,
  priceService,
  pricingService,
  transactionService,
  treasuryService
});

app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      network: env.SOLANA_NETWORK,
      policyMonitorEnabled: env.ENABLE_POLICY_MONITOR
    },
    "ShieldFi backend listening"
  );
});
