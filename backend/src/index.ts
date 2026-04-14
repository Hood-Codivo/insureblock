import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { MongoStore } from "./repositories/mongo-store.js";
import { createApp } from "./app.js";
import { ClaimEngineService } from "./services/claim-engine-service.js";
import { KaminoService } from "./services/kamino-service.js";
import { MonitoringService } from "./services/monitoring-service.js";
import { MarketService } from "./services/market-service.js";
import { PolicyService } from "./services/policy-service.js";
import { PriceService } from "./services/price-service.js";
import { PricingService } from "./services/pricing-service.js";
import { QuickNodeClient } from "./services/quicknode-client.js";
import { TradeService } from "./services/trade-service.js";
import { TransactionService } from "./services/transaction-service.js";
import { TreasuryService } from "./services/treasury-service.js";

async function bootstrap() {
  const store = await MongoStore.connect(env);
  const quicknode = new QuickNodeClient(env);
  const priceService = new PriceService(env);
  const pricingService = new PricingService(priceService);
  const kaminoService = new KaminoService(env);
  const treasuryService = new TreasuryService(env, store, quicknode, kaminoService);
  const policyService = new PolicyService(env, store, pricingService, treasuryService);
  const marketService = new MarketService(priceService);
  const tradeService = new TradeService(
    env,
    store,
    priceService,
    pricingService,
    treasuryService
  );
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
      marketService,
      policyService,
      priceService,
      pricingService,
      tradeService,
      transactionService,
      treasuryService
    });

  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        network: env.SOLANA_NETWORK,
        policyMonitorEnabled: env.ENABLE_POLICY_MONITOR
      },
      "ShieldFi backend listening"
    );
  });

  const shutdown = async (signal: NodeJS.Signals) => {
    logger.info({ signal }, "Shutting down ShieldFi backend");
    monitoringService.stop();
    await store.close();

    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  };

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      void shutdown(signal).finally(() => {
        process.exit(0);
      });
    });
  }
}

void bootstrap().catch((error) => {
  logger.fatal({ err: error }, "Failed to start ShieldFi backend");
  process.exit(1);
});
