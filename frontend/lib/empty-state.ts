import type {
  AssetSnapshot,
  HistoryItem,
  MarketSnapshot,
  Policy,
  PortfolioSnapshot,
  PricingQuote,
  ShieldStats,
  TradeQuote,
  TradeRecord,
  VaultSnapshot,
} from "@/lib/types";

export const EMPTY_STATS: ShieldStats = {
  tvl: 0,
  activePolicies: 0,
  totalClaimsPaid: 0,
  solPrice: 0,
  premiumRevenue: 0,
  protocolRevenue: 0,
  yieldGenerated: 0,
  availablePayoutLiquidity: 0,
};

export const EMPTY_VAULT: VaultSnapshot = {
  totalTreasuryBalance: 0,
  treasuryWalletBalance: 0,
  deployedToYield: 0,
  yieldProvider: null,
  yieldVaultAddress: null,
  availablePayoutLiquidity: 0,
  premiumRevenue: 0,
  reserveRevenue: 0,
  protocolRevenue: 0,
  tradingFeeRevenue: 0,
  apy: 0,
  totalClaimsPaid: 0,
  yieldGenerated: 0,
  lpTotalDeposits: 0,
  vaultUtilization: 0,
  chart: [],
};

export const EMPTY_POLICIES: Policy[] = [];
export const EMPTY_HISTORY: HistoryItem[] = [];
export const EMPTY_TRADES: TradeRecord[] = [];

export function createEmptyTradeQuote(
  overrides: Partial<TradeQuote> = {},
): TradeQuote {
  return {
    inputToken: "USDC",
    outputToken: "SOL",
    inputAmount: 0,
    expectedOutputAmount: 0,
    minimumOutputAmount: 0,
    executionPrice: 0,
    slippageBps: 50,
    priceImpactPct: 0,
    routePlan: [],
    provider: "ShieldFi fallback",
    feeAmount: 0,
    feeUsd: 0,
    marketPrice: 0,
    protectionQuote: null,
    unsignedTransaction: null,
    requestId: null,
    executable: false,
    warning: null,
    ...overrides,
  };
}

export const EMPTY_MARKET: MarketSnapshot = {
  asset: {
    symbol: "SOL",
    name: "Solana",
    mint: "",
    decimals: 9,
    color: "#00d7a8",
    price: 0,
    change24h: 0
  } satisfies AssetSnapshot,
  interval: "15m",
  candles: [],
  high24h: 0,
  low24h: 0,
  volume24h: 0
};

export const EMPTY_PORTFOLIO: PortfolioSnapshot = {
  wallet: "",
  totalTrackedValueUsd: 0,
  totalCostBasisUsd: 0,
  totalPnlUsd: 0,
  totalPnlPct: 0,
  protectedNotionalUsd: 0,
  activePolicies: 0,
  tradeCount: 0,
  positions: [],
  recentTrades: [],
  lpPosition: null
};

export function createEmptyQuote(
  overrides: Partial<PricingQuote> = {},
): PricingQuote {
  return {
    token: "SOL",
    amount: 10,
    durationHours: 72,
    downsidePercent: 30,
    currentPrice: 0,
    triggerPrice: 0,
    premium: 0,
    maxPayout: 0,
    riskFactor: 0,
    durationMultiplier: 0,
    volatilityMultiplier: 0,
    ...overrides,
  };
}
