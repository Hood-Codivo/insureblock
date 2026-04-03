import type {
  HistoryItem,
  PolicyRecord,
  VaultActionInput,
  VaultSnapshot
} from "../types/shieldfi.js";

export class MemoryStore {
  private policies: PolicyRecord[] = [
    {
      id: "POL-8A2D1",
      wallet: "WalletConnected",
      token: "SOL",
      protectedAmount: 10,
      entryPrice: 174.62,
      triggerPrice: 122.23,
      durationHours: 72,
      expiryTimestamp: new Date(Date.now() + 1000 * 60 * 60 * 52).toISOString(),
      premiumPaid: 0.54,
      payoutAmount: 4.2,
      status: "active",
      liveMarketPrice: 171.12,
      claimed: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
      transactionSignature: "4hE7q...policy"
    },
    {
      id: "POL-4Z7K2",
      wallet: "WalletConnected",
      token: "SOL",
      protectedAmount: 24,
      entryPrice: 181.11,
      triggerPrice: 153.94,
      durationHours: 168,
      expiryTimestamp: new Date(Date.now() + 1000 * 60 * 60 * 112).toISOString(),
      premiumPaid: 1.38,
      payoutAmount: 6.8,
      status: "active",
      liveMarketPrice: 171.12,
      claimed: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
      transactionSignature: "7fK2d...policy"
    }
  ];

  private history: HistoryItem[] = [
    {
      id: "HIST-1",
      type: "purchase",
      token: "SOL",
      amount: 0.54,
      status: "confirmed",
      signature: "5M8r...buy",
      timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
      description: "Purchased 72h protection for 10 SOL at a 30% threshold",
      wallet: "WalletConnected"
    },
    {
      id: "HIST-2",
      type: "lp_deposit",
      token: "SOL",
      amount: 15,
      status: "confirmed",
      signature: "93qJ...deposit",
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
      description: "Added liquidity to the ShieldFi treasury reserve",
      wallet: "WalletConnected"
    },
    {
      id: "HIST-3",
      type: "payout",
      token: "SOL",
      amount: 2.4,
      status: "confirmed",
      signature: "2aXw...claim",
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 38).toISOString(),
      description: "Policy settlement executed after trigger breach",
      wallet: "WalletConnected"
    }
  ];

  private vault: VaultSnapshot = {
    totalTreasuryBalance: 1428.34,
    availablePayoutLiquidity: 1092.41,
    premiumRevenue: 81.35,
    apy: 7.82,
    totalClaimsPaid: 212.9,
    yieldGenerated: 17.28,
    lpTotalDeposits: 1146.3,
    vaultUtilization: 23.5,
    chart: [
      { label: "Mon", tvl: 1182, yield: 11.1 },
      { label: "Tue", tvl: 1218, yield: 12.8 },
      { label: "Wed", tvl: 1254, yield: 13.6 },
      { label: "Thu", tvl: 1291, yield: 14.1 },
      { label: "Fri", tvl: 1334, yield: 15.4 },
      { label: "Sat", tvl: 1378, yield: 16.3 },
      { label: "Sun", tvl: 1428, yield: 17.28 }
    ]
  };

  getPolicies(wallet?: string) {
    if (!wallet) {
      return [...this.policies];
    }

    return this.policies.filter((policy) => policy.wallet === wallet);
  }

  findPolicy(id: string) {
    return this.policies.find((policy) => policy.id === id) ?? null;
  }

  createPolicy(policy: PolicyRecord) {
    this.policies = [policy, ...this.policies];
    return policy;
  }

  updatePolicy(id: string, updates: Partial<PolicyRecord>) {
    this.policies = this.policies.map((policy) =>
      policy.id === id ? { ...policy, ...updates } : policy
    );
    return this.policies.find((policy) => policy.id === id) ?? null;
  }

  getExpiringPolicies(now = new Date()) {
    return this.policies.filter((policy) => {
      return new Date(policy.expiryTimestamp) <= now && !policy.claimed;
    });
  }

  getVault() {
    return { ...this.vault, chart: [...this.vault.chart] };
  }

  setVault(next: VaultSnapshot) {
    this.vault = next;
  }

  updateVault(partial: Partial<VaultSnapshot>) {
    this.vault = {
      ...this.vault,
      ...partial
    };
    return this.getVault();
  }

  recordHistory(item: HistoryItem) {
    this.history = [item, ...this.history];
    return item;
  }

  getHistory(wallet?: string) {
    if (!wallet) {
      return [...this.history];
    }

    return this.history.filter((item) => !item.wallet || item.wallet === wallet);
  }

  applyVaultAction(action: VaultActionInput) {
    if (action.action === "deposit") {
      this.vault = {
        ...this.vault,
        totalTreasuryBalance: this.vault.totalTreasuryBalance + action.amount,
        availablePayoutLiquidity: this.vault.availablePayoutLiquidity + action.amount,
        lpTotalDeposits: this.vault.lpTotalDeposits + action.amount
      };
    } else {
      this.vault = {
        ...this.vault,
        totalTreasuryBalance: Math.max(0, this.vault.totalTreasuryBalance - action.amount),
        availablePayoutLiquidity: Math.max(
          0,
          this.vault.availablePayoutLiquidity - action.amount
        ),
        lpTotalDeposits: Math.max(0, this.vault.lpTotalDeposits - action.amount)
      };
    }

    return this.getVault();
  }
}
