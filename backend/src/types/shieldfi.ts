export type PolicyStatus =
  | "active"
  | "triggered"
  | "expired"
  | "claimed"
  | "settled"
  | "pending";

export type HistoryItemType =
  | "purchase"
  | "payout"
  | "lp_deposit"
  | "lp_withdrawal"
  | "wallet_tx";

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
  availablePayoutLiquidity: number;
  premiumRevenue: number;
  apy: number;
  totalClaimsPaid: number;
  yieldGenerated: number;
  lpTotalDeposits: number;
  vaultUtilization: number;
  chart: VaultPoint[];
}

export interface ShieldStats {
  tvl: number;
  activePolicies: number;
  totalClaimsPaid: number;
  solPrice: number;
  premiumRevenue: number;
  yieldGenerated: number;
  availablePayoutLiquidity: number;
}

export interface CreatePolicyInput {
  wallet: string;
  quote: PricingQuote;
  signature?: string;
}

export interface VaultActionInput {
  wallet: string;
  amount: number;
  action: "deposit" | "withdraw";
  signature?: string;
}

