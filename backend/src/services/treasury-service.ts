import { randomUUID } from "node:crypto";

import type { Env } from "../config/env.js";
import { MemoryStore } from "../repositories/memory-store.js";
import { KaminoService } from "./kamino-service.js";
import { QuickNodeClient } from "./quicknode-client.js";
import type { ShieldStats, VaultActionInput } from "../types/shieldfi.js";

export class TreasuryService {
  constructor(
    private readonly env: Env,
    private readonly store: MemoryStore,
    private readonly quicknode: QuickNodeClient,
    private readonly kamino: KaminoService
  ) {}

  async getVaultSnapshot() {
    const snapshot = this.store.getVault();
    const onChainBalance = await this.quicknode.getTreasuryBalance(
      this.env.TREASURY_WALLET
    );

    const merged = {
      ...snapshot,
      totalTreasuryBalance:
        onChainBalance > 0 ? Number(onChainBalance.toFixed(3)) : snapshot.totalTreasuryBalance
    };

    return this.kamino.enrichVaultSnapshot(merged);
  }

  async getStats(activePolicies: number, solPrice: number): Promise<ShieldStats> {
    const vault = await this.getVaultSnapshot();
    return {
      tvl: vault.totalTreasuryBalance,
      activePolicies,
      totalClaimsPaid: vault.totalClaimsPaid,
      solPrice,
      premiumRevenue: vault.premiumRevenue,
      yieldGenerated: vault.yieldGenerated,
      availablePayoutLiquidity: vault.availablePayoutLiquidity
    };
  }

  applyVaultAction(input: VaultActionInput) {
    const snapshot = this.store.applyVaultAction(input);
    this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: input.action === "deposit" ? "lp_deposit" : "lp_withdrawal",
      token: "SOL",
      amount: input.amount,
      status: input.action === "deposit" ? "confirmed" : "pending",
      signature: input.signature ?? `vault-${input.action}`,
      timestamp: new Date().toISOString(),
      description:
        input.action === "deposit"
          ? "Added liquidity to the ShieldFi treasury reserve"
          : "Requested withdrawal from the ShieldFi treasury reserve",
      wallet: input.wallet
    });
    return snapshot;
  }

  recordClaimPayout(wallet: string, amount: number, signature: string) {
    const snapshot = this.store.getVault();
    this.store.updateVault({
      totalTreasuryBalance: Math.max(0, snapshot.totalTreasuryBalance - amount),
      availablePayoutLiquidity: Math.max(
        0,
        snapshot.availablePayoutLiquidity - amount
      ),
      totalClaimsPaid: snapshot.totalClaimsPaid + amount
    });

    this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "payout",
      token: "SOL",
      amount,
      status: "confirmed",
      signature,
      timestamp: new Date().toISOString(),
      description: "Policy settlement executed after trigger breach",
      wallet
    });
  }
}

