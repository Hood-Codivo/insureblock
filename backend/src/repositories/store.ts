import type {
  CreateTradeInput,
  HistoryItem,
  PolicyRecord,
  PortfolioSnapshot,
  TradeRecord,
  VaultActionInput,
  VaultSnapshot,
} from "../types/shieldfi.js";

export interface Store {
  listPolicies(wallet?: string): Promise<PolicyRecord[]>;
  findPolicy(id: string): Promise<PolicyRecord | null>;
  createPolicy(policy: PolicyRecord): Promise<PolicyRecord>;
  updatePolicy(
    id: string,
    updates: Partial<PolicyRecord>,
  ): Promise<PolicyRecord | null>;
  listTrades(wallet?: string): Promise<TradeRecord[]>;
  findTrade(id: string): Promise<TradeRecord | null>;
  createTrade(trade: CreateTradeInput & { id: string; createdAt: string }): Promise<TradeRecord>;
  updateTrade(id: string, updates: Partial<TradeRecord>): Promise<TradeRecord | null>;
  getExpiringPolicies(now?: Date): Promise<PolicyRecord[]>;
  getVault(): Promise<VaultSnapshot>;
  setVault(next: VaultSnapshot): Promise<void>;
  updateVault(partial: Partial<VaultSnapshot>): Promise<VaultSnapshot>;
  recordHistory(item: HistoryItem): Promise<HistoryItem>;
  getHistory(wallet?: string): Promise<HistoryItem[]>;
  applyVaultAction(action: VaultActionInput): Promise<VaultSnapshot>;
}

export function createDefaultVaultSnapshot(): VaultSnapshot {
  return {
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
}
