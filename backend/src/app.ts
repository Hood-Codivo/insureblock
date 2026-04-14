import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";

import { logger } from "./lib/logger.js";
import { ClaimEngineService } from "./services/claim-engine-service.js";
import { MarketService } from "./services/market-service.js";
import { MonitoringService } from "./services/monitoring-service.js";
import { PolicyService } from "./services/policy-service.js";
import { PriceService } from "./services/price-service.js";
import { PricingService } from "./services/pricing-service.js";
import { TradeService } from "./services/trade-service.js";
import { TreasuryService } from "./services/treasury-service.js";
import { TransactionService } from "./services/transaction-service.js";

export interface AppServices {
  claimEngine: ClaimEngineService;
  monitoringService: MonitoringService;
  marketService: MarketService;
  policyService: PolicyService;
  priceService: PriceService;
  pricingService: PricingService;
  tradeService: TradeService;
  transactionService: TransactionService;
  treasuryService: TreasuryService;
}

const asyncHandler =
  (
    handler: (
      request: Request,
      response: Response,
      next: NextFunction,
    ) => Promise<void>,
  ) =>
  (request: Request, response: Response, next: NextFunction) => {
    void handler(request, response, next).catch(next);
  };

export function createApp(services: AppServices) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use((request, response, next) => {
    const startedAt = Date.now();
    response.on("finish", () => {
      logger.info(
        {
          method: request.method,
          path: request.path,
          statusCode: response.statusCode,
          durationMs: Date.now() - startedAt,
        },
        "HTTP request completed",
      );
    });
    next();
  });

  app.get(
    "/health",
    asyncHandler(async (_request, response) => {
      response.json({
        ok: true,
        service: "shieldfi-backend",
        timestamp: new Date().toISOString(),
      });
    }),
  );

  app.get(
    "/api/stats",
    asyncHandler(async (_request, response) => {
      const policies = await services.policyService.listPolicies();
      const activePolicies = policies.filter(
        (policy) => policy.status === "active",
      ).length;
      const solPrice = await services.priceService.getSolPrice();
      response.json(
        await services.treasuryService.getStats(activePolicies, solPrice),
      );
    }),
  );

  app.post(
    "/api/pricing/quote",
    asyncHandler(async (request, response) => {
      response.json(await services.pricingService.quote(request.body));
    }),
  );

  app.get(
    "/api/trading/assets",
    asyncHandler(async (_request, response) => {
      response.json(await services.marketService.listAssets());
    }),
  );

  app.get(
    "/api/trading/market",
    asyncHandler(async (request, response) => {
      const symbol =
        typeof request.query.symbol === "string" ? request.query.symbol : "SOL";
      const interval =
        typeof request.query.interval === "string"
          ? request.query.interval
          : "15m";
      response.json(
        await services.marketService.getMarketSnapshot(symbol, interval),
      );
    }),
  );

  app.post(
    "/api/trading/quote",
    asyncHandler(async (request, response) => {
      response.json(await services.tradeService.getQuote(request.body));
    }),
  );

  app.post(
    "/api/trading/execute",
    asyncHandler(async (request, response) => {
      response.json(await services.tradeService.executeTrade(request.body));
    }),
  );

  app.get(
    "/api/trades",
    asyncHandler(async (request, response) => {
      const wallet =
        typeof request.query.wallet === "string"
          ? request.query.wallet
          : undefined;
      response.json(await services.tradeService.listTrades(wallet));
    }),
  );

  app.get(
    "/api/portfolio",
    asyncHandler(async (request, response) => {
      const wallet =
        typeof request.query.wallet === "string"
          ? request.query.wallet
          : undefined;

      if (!wallet) {
        response.status(400).json({ message: "wallet query parameter is required" });
        return;
      }

      response.json(await services.tradeService.getPortfolio(wallet));
    }),
  );

  app.get(
    "/api/policies",
    asyncHandler(async (request, response) => {
      const wallet =
        typeof request.query.wallet === "string"
          ? request.query.wallet
          : undefined;
      const livePrice = await services.priceService.getSolPrice();
      const policies = await services.policyService.listPolicies(wallet);
      const updatedPolicies = await Promise.all(
        policies.map(async (policy) => {
          return (
            (await services.policyService.updateMarketPrice(
              policy.id,
              livePrice,
            )) ?? policy
          );
        }),
      );
      response.json(updatedPolicies);
    }),
  );

  app.post(
    "/api/policies",
    asyncHandler(async (request, response) => {
      response
        .status(201)
        .json(await services.policyService.createPolicy(request.body));
    }),
  );

  app.post(
    "/api/policies/:id/settle",
    asyncHandler(async (request, response) => {
      const policyId = Array.isArray(request.params.id)
        ? request.params.id[0]
        : request.params.id;
      const settled = await services.claimEngine.settlePolicy(policyId);
      if (!settled) {
        response
          .status(404)
          .json({ message: "Policy not found or already settled" });
        return;
      }

      response.json(settled);
    }),
  );

  app.get(
    "/api/vault",
    asyncHandler(async (_request, response) => {
      response.json(await services.treasuryService.getVaultSnapshot());
    }),
  );

  app.get(
    "/api/vault/position",
    asyncHandler(async (request, response) => {
      const wallet =
        typeof request.query.wallet === "string"
          ? request.query.wallet
          : undefined;

      if (!wallet) {
        response.json(null);
        return;
      }

      response.json(await services.treasuryService.getLiquidityPosition(wallet));
    }),
  );

  app.post(
    "/api/vault/deposit",
    asyncHandler(async (request, response) => {
      const snapshot = await services.treasuryService.applyVaultAction({
        ...request.body,
        action: "deposit",
      });
      response.json({
        ok: true,
        message: "LP deposit recorded",
        snapshot,
      });
    }),
  );

  app.post(
    "/api/vault/withdraw",
    asyncHandler(async (request, response) => {
      const snapshot = await services.treasuryService.applyVaultAction({
        ...request.body,
        action: "withdraw",
      });
      response.json({
        ok: true,
        message: "LP withdrawal request recorded",
        snapshot,
      });
    }),
  );

  app.post(
    "/api/vault/deploy-yield",
    asyncHandler(async (request, response) => {
      const snapshot = await services.treasuryService.deployToYield({
        ...request.body,
        action: "deploy",
      });
      response.json({
        ok: true,
        message: "Treasury capital deployed to yield routing",
        snapshot,
      });
    }),
  );

  app.post(
    "/api/vault/recall-yield",
    asyncHandler(async (request, response) => {
      const snapshot = await services.treasuryService.recallFromYield({
        ...request.body,
        action: "recall",
      });
      response.json({
        ok: true,
        message: "Treasury capital recalled from yield routing",
        snapshot,
      });
    }),
  );

  app.get(
    "/api/history",
    asyncHandler(async (request, response) => {
      const wallet =
        typeof request.query.wallet === "string"
          ? request.query.wallet
          : undefined;
      response.json(await services.transactionService.getHistory(wallet));
    }),
  );

  app.post(
    "/api/webhooks/quicknode",
    asyncHandler(async (request, response) => {
      const settled = await services.monitoringService.handleQuickNodeWebhook(
        request.body,
      );
      response.json({ ok: true, settledCount: settled.length });
    }),
  );

  app.post(
    "/api/jobs/monitor-expiries",
    asyncHandler(async (_request, response) => {
      const settled = await services.monitoringService.triggerManualSweep();
      response.json({ ok: true, settledCount: settled.length });
    }),
  );

  app.use(
    (
      error: Error,
      _request: Request,
      response: Response,
      _next: NextFunction,
    ) => {
      logger.error({ err: error }, "Unhandled API error");
      response.status(500).json({
        ok: false,
        message: error.message,
      });
    },
  );

  return app;
}
