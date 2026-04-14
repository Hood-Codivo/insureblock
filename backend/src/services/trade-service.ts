import { randomUUID } from "node:crypto";

import type { Env } from "../config/env.js";
import {
  getAssetByMint,
  getAssetBySymbol,
} from "../lib/assets.js";
import type { Store } from "../repositories/store.js";
import type {
  CreateTradeInput,
  ExecuteTradeInput,
  ExecuteTradeResult,
  LiquidityPositionSnapshot,
  PortfolioPosition,
  PortfolioSnapshot,
  PricingQuote,
  TradeQuote,
  TradeQuoteRequest,
  TradeRecord,
  TradeRouteLeg,
} from "../types/shieldfi.js";
import { PricingService } from "./pricing-service.js";
import { PriceService } from "./price-service.js";
import { TreasuryService } from "./treasury-service.js";

type JupiterOrderResponse = {
  inAmount?: string;
  outAmount?: string;
  otherAmountThreshold?: string;
  priceImpactPct?: string;
  routePlan?: Array<{
    percent?: number;
    bps?: number;
    swapInfo?: {
      label?: string;
      inAmount?: string;
      outAmount?: string;
      feeAmount?: string;
      inputMint?: string;
      outputMint?: string;
    };
  }>;
  transaction?: string;
  requestId?: string;
};

function round(value: number, digits = 6) {
  return Number(value.toFixed(digits));
}

function splitRevenue(totalAmount: number, protocolShareBps: number) {
  const protocolRevenueAmount = round(
    totalAmount * (protocolShareBps / 10_000),
    6,
  );

  return {
    protocolRevenueAmount,
    reserveRevenueAmount: round(totalAmount - protocolRevenueAmount, 6),
  };
}

function buildFallbackRoute(
  inputAmount: number,
  outputAmount: number,
): TradeRouteLeg[] {
  return [
    {
      venue: "ShieldFi",
      label: "Fallback routing model",
      percent: 100,
      inputAmount,
      outputAmount,
      feeAmount: 0,
    },
  ];
}

function buildFallbackExecutionSignature() {
  return `simulated-${randomUUID()}`;
}

function getJupiterHeaders(env: Env) {
  return env.JUPITER_API_KEY
    ? { "x-api-key": env.JUPITER_API_KEY }
    : undefined;
}

function getJupiterOrderUrl(env: Env) {
  return new URL("/ultra/v1/order", env.JUPITER_API_BASE_URL);
}

function getJupiterExecuteUrl(env: Env) {
  return new URL("/ultra/v1/execute", env.JUPITER_API_BASE_URL);
}

export class TradeService {
  constructor(
    private readonly env: Env,
    private readonly store: Store,
    private readonly priceService: PriceService,
    private readonly pricingService: PricingService,
    private readonly treasuryService: TreasuryService,
  ) {}

  async listTrades(wallet?: string) {
    return this.store.listTrades(wallet);
  }

  private async buildProtectionQuote(
    request: TradeQuoteRequest,
    expectedOutputAmount: number,
  ): Promise<PricingQuote | null> {
    if (
      request.outputToken !== "SOL" ||
      !request.protectionDurationHours ||
      !request.protectionDownsidePercent
    ) {
      return null;
    }

    return this.pricingService.quote({
      token: request.outputToken,
      amount: expectedOutputAmount,
      durationHours: request.protectionDurationHours,
      downsidePercent: request.protectionDownsidePercent,
    });
  }

  private async fetchJupiterQuote(
    request: TradeQuoteRequest,
  ): Promise<JupiterOrderResponse | null> {
    const inputAsset = getAssetBySymbol(request.inputToken);
    const outputAsset = getAssetBySymbol(request.outputToken);
    if (!inputAsset || !outputAsset) {
      return null;
    }

    const url = getJupiterOrderUrl(this.env);
    url.searchParams.set("inputMint", inputAsset.mint);
    url.searchParams.set("outputMint", outputAsset.mint);
    url.searchParams.set(
      "amount",
      Math.round(request.inputAmount * 10 ** inputAsset.decimals).toString(),
    );
    url.searchParams.set(
      "slippageBps",
      String(request.slippageBps ?? this.env.DEFAULT_SLIPPAGE_BPS),
    );

    if (request.wallet) {
      url.searchParams.set("taker", request.wallet);
    }

    const response = await fetch(url, {
      headers: getJupiterHeaders(this.env),
    });
    if (!response.ok) {
      throw new Error(`Jupiter order request returned ${response.status}`);
    }

    return (await response.json()) as JupiterOrderResponse;
  }

  async getQuote(request: TradeQuoteRequest): Promise<TradeQuote> {
    const inputAsset = getAssetBySymbol(request.inputToken);
    const outputAsset = getAssetBySymbol(request.outputToken);

    if (!inputAsset || !outputAsset) {
      throw new Error("ShieldFi spot trading currently supports SOL and USDC only.");
    }

    if (inputAsset.symbol === outputAsset.symbol) {
      throw new Error("Choose two different assets to build a trade.");
    }

    if (request.inputAmount <= 0) {
      throw new Error("Trade amount must be greater than zero.");
    }

    const slippageBps = request.slippageBps ?? this.env.DEFAULT_SLIPPAGE_BPS;
    const inputPrice = await this.priceService.getSpotPrice(inputAsset.symbol);
    const outputPrice = await this.priceService.getSpotPrice(outputAsset.symbol);
    const marketPrice = round(inputPrice / outputPrice, 6);

    try {
      const jupiter = await this.fetchJupiterQuote(request);
      if (!jupiter?.outAmount) {
        throw new Error("Jupiter quote did not return an output amount.");
      }

      const expectedOutputAmount =
        Number(jupiter.outAmount) / 10 ** outputAsset.decimals;
      const minimumOutputAmount =
        Number(jupiter.otherAmountThreshold ?? jupiter.outAmount) /
        10 ** outputAsset.decimals;
      const routePlan =
        jupiter.routePlan?.map((route) => {
          const legOutputAsset = getAssetByMint(
            route.swapInfo?.outputMint ?? outputAsset.mint,
          );

          return {
            venue: route.swapInfo?.label ?? "Jupiter route",
            label: route.swapInfo?.label ?? "Jupiter route",
            percent: route.percent ?? (route.bps ? route.bps / 100 : 100),
            inputAmount:
              Number(route.swapInfo?.inAmount ?? 0) / 10 ** inputAsset.decimals,
            outputAmount:
              Number(route.swapInfo?.outAmount ?? 0) /
              10 ** (legOutputAsset?.decimals ?? outputAsset.decimals),
            feeAmount:
              Number(route.swapInfo?.feeAmount ?? 0) /
              10 ** (legOutputAsset?.decimals ?? outputAsset.decimals),
          } satisfies TradeRouteLeg;
        }) ?? buildFallbackRoute(request.inputAmount, expectedOutputAmount);
      const protectionQuote = await this.buildProtectionQuote(
        request,
        expectedOutputAmount,
      );

      return {
        inputToken: inputAsset.symbol,
        outputToken: outputAsset.symbol,
        inputAmount: request.inputAmount,
        expectedOutputAmount: round(expectedOutputAmount, 6),
        minimumOutputAmount: round(minimumOutputAmount, 6),
        executionPrice: round(expectedOutputAmount / request.inputAmount, 6),
        slippageBps,
        priceImpactPct: Number(jupiter.priceImpactPct ?? 0),
        routePlan,
        provider: "Jupiter Ultra",
        feeAmount: 0,
        feeUsd: 0,
        marketPrice,
        protectionQuote,
        unsignedTransaction: jupiter.transaction ?? null,
        requestId: jupiter.requestId ?? null,
        executable: Boolean(jupiter.transaction && jupiter.requestId),
        warning: null,
      };
    } catch {
      const expectedOutputAmount = round(
        (request.inputAmount * inputPrice) / outputPrice * (1 - slippageBps / 20_000),
        6,
      );
      const protectionQuote = await this.buildProtectionQuote(
        request,
        expectedOutputAmount,
      );

      return {
        inputToken: inputAsset.symbol,
        outputToken: outputAsset.symbol,
        inputAmount: request.inputAmount,
        expectedOutputAmount,
        minimumOutputAmount: round(
          expectedOutputAmount * (1 - slippageBps / 10_000),
          6,
        ),
        executionPrice: round(expectedOutputAmount / request.inputAmount, 6),
        slippageBps,
        priceImpactPct: round(slippageBps / 10_000, 4),
        routePlan: buildFallbackRoute(request.inputAmount, expectedOutputAmount),
        provider: "ShieldFi fallback",
        feeAmount: 0,
        feeUsd: 0,
        marketPrice,
        protectionQuote,
        unsignedTransaction: null,
        requestId: null,
        executable: true,
        warning:
          "Live Jupiter execution is unavailable right now. ShieldFi can still record this trade in fallback mode.",
      };
    }
  }

  private async recordTrade(input: CreateTradeInput) {
    const trade = await this.store.createTrade({
      ...input,
      id: `TRD-${randomUUID().slice(0, 8).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    });

    if (input.feeAmount > 0) {
      await this.treasuryService.recordTradeRevenue({
        totalFeeAmount: input.feeAmount,
        reserveRevenueAmount: input.reserveRevenueAmount,
        protocolRevenueAmount: input.protocolRevenueAmount,
      });
    }

    return trade;
  }

  private async finalizeExecution(
    input: ExecuteTradeInput,
    execution: {
      signature: string;
      status: "confirmed" | "failed";
      simulated: boolean;
    },
  ): Promise<ExecuteTradeResult> {
    const revenueSplit = splitRevenue(
      input.quote.feeAmount,
      this.env.PROTOCOL_TRADING_FEE_SHARE_BPS,
    );
    const trade = await this.recordTrade({
      wallet: input.wallet,
      inputToken: input.quote.inputToken,
      outputToken: input.quote.outputToken,
      inputAmount: input.quote.inputAmount,
      outputAmount: input.quote.expectedOutputAmount,
      executionPrice: input.quote.executionPrice,
      marketPrice: input.quote.marketPrice,
      slippageBps: input.quote.slippageBps,
      priceImpactPct: input.quote.priceImpactPct,
      feeAmount: input.quote.feeAmount,
      feeUsd: input.quote.feeUsd,
      reserveRevenueAmount: revenueSplit.reserveRevenueAmount,
      protocolRevenueAmount: revenueSplit.protocolRevenueAmount,
      routePlan: input.quote.routePlan,
      provider: input.quote.provider,
      status: execution.status,
      transactionSignature: execution.signature,
    });

    await this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "trade",
      token: input.quote.outputToken,
      amount: input.quote.expectedOutputAmount,
      status: trade.status === "failed" ? "failed" : "confirmed",
      signature: execution.signature,
      timestamp: new Date().toISOString(),
      description: `Executed ${input.quote.inputAmount} ${input.quote.inputToken} -> ${input.quote.expectedOutputAmount} ${input.quote.outputToken}`,
      wallet: input.wallet,
    });

    return {
      id: trade.id,
      signature: execution.signature,
      status: trade.status,
      simulated: execution.simulated,
    };
  }

  async executeTrade(input: ExecuteTradeInput): Promise<ExecuteTradeResult> {
    const canExecuteLiveTrade = Boolean(
      input.quote.executable &&
        input.quote.requestId &&
        input.quote.unsignedTransaction,
    );

    if (!canExecuteLiveTrade) {
      return this.finalizeExecution(input, {
        signature: buildFallbackExecutionSignature(),
        status: "confirmed",
        simulated: true,
      });
    }

    if (!input.signedTransaction) {
      throw new Error("A signed Jupiter transaction is required for live trade execution.");
    }

    const response = await fetch(getJupiterExecuteUrl(this.env), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(getJupiterHeaders(this.env) ?? {}),
      },
      body: JSON.stringify({
        signedTransaction: input.signedTransaction,
        requestId: input.quote.requestId,
      }),
    });

    if (!response.ok) {
      throw new Error(`Jupiter execute request returned ${response.status}`);
    }

    const payload = (await response.json()) as {
      signature?: string;
      status?: string;
      txid?: string;
    };
    const signature = payload.signature ?? payload.txid;
    if (!signature) {
      throw new Error("Trade execution did not return a transaction signature.");
    }

    return this.finalizeExecution(input, {
      signature,
      status: payload.status === "failed" ? "failed" : "confirmed",
      simulated: false,
    });
  }

  private async buildPositions(
    wallet: string,
    trades: TradeRecord[],
  ): Promise<PortfolioPosition[]> {
    const solPrice = await this.priceService.getSpotPrice("SOL");
    const buckets = new Map<
      string,
      { quantity: number; costBasisUsd: number; protectedValueUsd: number }
    >();

    for (const trade of trades.filter((item) => item.status === "confirmed")) {
      if (trade.inputToken === "USDC" && trade.outputToken === "SOL") {
        const current = buckets.get("SOL") ?? {
          quantity: 0,
          costBasisUsd: 0,
          protectedValueUsd: 0,
        };
        current.quantity += trade.outputAmount;
        current.costBasisUsd += trade.inputAmount;
        buckets.set("SOL", current);
      }

      if (trade.inputToken === "SOL" && trade.outputToken === "USDC") {
        const current = buckets.get("SOL") ?? {
          quantity: 0,
          costBasisUsd: 0,
          protectedValueUsd: 0,
        };
        if (current.quantity > 0) {
          const averageCost = current.costBasisUsd / current.quantity;
          current.quantity = Math.max(0, current.quantity - trade.inputAmount);
          current.costBasisUsd = Math.max(
            0,
            current.costBasisUsd - trade.inputAmount * averageCost,
          );
        }
        buckets.set("SOL", current);
      }
    }

    const policies = await this.store.listPolicies(wallet);
    const protectedValueUsd = policies
      .filter((policy) => policy.status === "active")
      .reduce((total, policy) => total + policy.protectedAmount * policy.liveMarketPrice, 0);

    const solBucket = buckets.get("SOL");
    if (!solBucket || solBucket.quantity <= 0) {
      return [];
    }

    const marketValueUsd = solBucket.quantity * solPrice;
    const pnlUsd = marketValueUsd - solBucket.costBasisUsd;

    return [
      {
        symbol: "SOL",
        quantity: round(solBucket.quantity, 6),
        averageEntryPrice:
          solBucket.quantity > 0 ? round(solBucket.costBasisUsd / solBucket.quantity, 2) : 0,
        marketPrice: round(solPrice, 2),
        marketValueUsd: round(marketValueUsd, 2),
        costBasisUsd: round(solBucket.costBasisUsd, 2),
        pnlUsd: round(pnlUsd, 2),
        pnlPct:
          solBucket.costBasisUsd > 0
            ? round((pnlUsd / solBucket.costBasisUsd) * 100, 2)
            : 0,
        protectedValueUsd: round(protectedValueUsd, 2),
      },
    ];
  }

  async getPortfolio(wallet: string): Promise<PortfolioSnapshot> {
    const trades = await this.store.listTrades(wallet);
    const [positions, lpPosition, policies] = await Promise.all([
      this.buildPositions(wallet, trades),
      this.treasuryService.getLiquidityPosition(wallet),
      this.store.listPolicies(wallet),
    ]);

    const totalTrackedValueUsd = positions.reduce(
      (total, position) => total + position.marketValueUsd,
      0,
    );
    const totalCostBasisUsd = positions.reduce(
      (total, position) => total + position.costBasisUsd,
      0,
    );
    const totalPnlUsd = positions.reduce(
      (total, position) => total + position.pnlUsd,
      0,
    );
    const protectedNotionalUsd = positions.reduce(
      (total, position) => total + position.protectedValueUsd,
      0,
    );
    const activePolicies = policies.filter(
      (policy) => policy.status === "active",
    ).length;

    return {
      wallet,
      totalTrackedValueUsd: round(totalTrackedValueUsd, 2),
      totalCostBasisUsd: round(totalCostBasisUsd, 2),
      totalPnlUsd: round(totalPnlUsd, 2),
      totalPnlPct:
        totalCostBasisUsd > 0 ? round((totalPnlUsd / totalCostBasisUsd) * 100, 2) : 0,
      protectedNotionalUsd: round(protectedNotionalUsd, 2),
      activePolicies,
      tradeCount: trades.length,
      positions,
      recentTrades: trades.slice(0, 8),
      lpPosition: lpPosition as LiquidityPositionSnapshot | null,
    };
  }
}
