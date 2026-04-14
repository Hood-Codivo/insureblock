export type PolicyStatus =
  | "active"
  | "triggered"
  | "expired"
  | "claimed"
  | "settled"
  | "pending";

export type TradeStatus =
  | "quoted"
  | "awaiting_signature"
  | "submitted"
  | "confirmed"
  | "failed";

export type HistoryItemType =
  | "trade"
  | "purchase"
  | "payout"
  | "lp_deposit"
  | "lp_withdrawal"
  | "yield_deploy"
  | "yield_recall"
  | "wallet_tx";

export interface AssetSnapshot {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  color: string;
  price: number;
  change24h: number;
}

export interface MarketCandle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketSnapshot {
  asset: AssetSnapshot;
  interval: string;
  candles: MarketCandle[];
  high24h: number;
  low24h: number;
  volume24h: number;
}

export interface PricingQuoteRequest {
  token: string;
  amount: number;
  durationHours: number;
  downsidePercent: number;
}

export interface PricingQuote extends PricingQuoteRequest {
  currentPrice: number;
  triggerPrice: number;
  premium: number;
  maxPayout: number;
  riskFactor: number;
  durationMultiplier: number;
  volatilityMultiplier: number;
}

export interface PolicyRecord {
  id: string;
  wallet: string;
  tradeId?: string;
  token: string;
  protectedAmount: number;
  entryPrice: number;
  triggerPrice: number;
  durationHours: number;
  expiryTimestamp: string;
  premiumPaid: number;
  payoutAmount: number;
  status: PolicyStatus;
  liveMarketPrice: number;
  claimed: boolean;
  createdAt: string;
  transactionSignature?: string;
}

export interface TradeRouteLeg {
  venue: string;
  label: string;
  percent: number;
  inputAmount: number;
  outputAmount: number;
  feeAmount: number;
}

export interface TradeQuoteRequest {
  wallet?: string;
  inputToken: string;
  outputToken: string;
  inputAmount: number;
  slippageBps?: number;
  protectionDurationHours?: number;
  protectionDownsidePercent?: number;
}

export interface TradeQuote {
  inputToken: string;
  outputToken: string;
  inputAmount: number;
  expectedOutputAmount: number;
  minimumOutputAmount: number;
  executionPrice: number;
  slippageBps: number;
  priceImpactPct: number;
  routePlan: TradeRouteLeg[];
  provider: string;
  feeAmount: number;
  feeUsd: number;
  marketPrice: number;
  protectionQuote: PricingQuote | null;
  unsignedTransaction: string | null;
  requestId: string | null;
  executable: boolean;
  warning: string | null;
}

export interface TradeRecord {
  id: string;
  wallet: string;
  inputToken: string;
  outputToken: string;
  inputAmount: number;
  outputAmount: number;
  executionPrice: number;
  marketPrice: number;
  slippageBps: number;
  priceImpactPct: number;
  feeAmount: number;
  feeUsd: number;
  reserveRevenueAmount: number;
  protocolRevenueAmount: number;
  routePlan: TradeRouteLeg[];
  status: TradeStatus;
  provider: string;
  createdAt: string;
  transactionSignature?: string;
  policyId?: string;
}

export interface CreateTradeInput {
  wallet: string;
  inputToken: string;
  outputToken: string;
  inputAmount: number;
  outputAmount: number;
  executionPrice: number;
  marketPrice: number;
  slippageBps: number;
  priceImpactPct: number;
  feeAmount: number;
  feeUsd: number;
  reserveRevenueAmount: number;
  protocolRevenueAmount: number;
  routePlan: TradeRouteLeg[];
  provider: string;
  status: TradeStatus;
  transactionSignature?: string;
  policyId?: string;
}

export interface ExecuteTradeInput {
  wallet: string;
  quote: TradeQuote;
  signedTransaction?: string;
}

export interface ExecuteTradeResult {
  id: string;
  signature: string;
  status: TradeStatus;
  simulated: boolean;
}

export interface PortfolioPosition {
  symbol: string;
  quantity: number;
  averageEntryPrice: number;
  marketPrice: number;
  marketValueUsd: number;
  costBasisUsd: number;
  pnlUsd: number;
  pnlPct: number;
  protectedValueUsd: number;
}

export interface PortfolioSnapshot {
  wallet: string;
  totalTrackedValueUsd: number;
  totalCostBasisUsd: number;
  totalPnlUsd: number;
  totalPnlPct: number;
  protectedNotionalUsd: number;
  activePolicies: number;
  tradeCount: number;
  positions: PortfolioPosition[];
  recentTrades: TradeRecord[];
  lpPosition: LiquidityPositionSnapshot | null;
}

export interface HistoryItem {
  id: string;
  type: HistoryItemType;
  token: string;
  amount: number;
  status: "confirmed" | "pending" | "failed";
  signature: string;
  timestamp: string;
  description: string;
  wallet?: string;
}

export interface VaultPoint {
  label: string;
  tvl: number;
  yield: number;
}

export interface VaultSnapshot {
  totalTreasuryBalance: number;
  treasuryWalletBalance: number;
  deployedToYield: number;
  yieldProvider: string | null;
  yieldVaultAddress: string | null;
  availablePayoutLiquidity: number;
  premiumRevenue: number;
  reserveRevenue: number;
  protocolRevenue: number;
  tradingFeeRevenue: number;
  apy: number;
  totalClaimsPaid: number;
  yieldGenerated: number;
  lpTotalDeposits: number;
  vaultUtilization: number;
  chart: VaultPoint[];
}

export interface LiquidityPositionSnapshot {
  wallet: string;
  depositedAmount: number;
  shares: number;
}

export interface ShieldStats {
  tvl: number;
  activePolicies: number;
  totalClaimsPaid: number;
  solPrice: number;
  premiumRevenue: number;
  protocolRevenue: number;
  yieldGenerated: number;
  availablePayoutLiquidity: number;
}

export interface CreatePolicyInput {
  wallet: string;
  quote: PricingQuote;
  signature: string;
  policyId?: string;
  tradeId?: string;
}

export interface VaultActionInput {
  wallet: string;
  amount: number;
  action: "deposit" | "withdraw";
  signature?: string;
}

export interface YieldActionInput {
  wallet: string;
  amount: number;
  provider?: string;
  vaultAddress?: string;
  action: "deploy" | "recall";
  signature?: string;
}
