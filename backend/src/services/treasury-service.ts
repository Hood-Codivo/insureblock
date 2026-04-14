import { randomUUID } from "node:crypto";

import type { Env } from "../config/env.js";
import type { Store } from "../repositories/store.js";
import type {
  LiquidityPositionSnapshot,
  ShieldStats,
  VaultActionInput,
  VaultSnapshot,
  YieldActionInput
} from "../types/shieldfi.js";
import { KaminoService } from "./kamino-service.js";
import { QuickNodeClient } from "./quicknode-client.js";

function roundSol(value: number) {
  return Number(value.toFixed(3));
}

export class TreasuryService {
  constructor(
    private readonly env: Env,
    private readonly store: Store,
    private readonly quicknode: QuickNodeClient,
    private readonly kamino: KaminoService
  ) {}

  private normalizeSnapshot(snapshot: VaultSnapshot) {
    const treasuryWalletBalance = Math.max(0, roundSol(snapshot.treasuryWalletBalance ?? 0));
    const deployedToYield = Math.max(0, roundSol(snapshot.deployedToYield ?? 0));
    const availablePayoutLiquidity = Math.max(
      0,
      roundSol(Math.min(snapshot.availablePayoutLiquidity ?? 0, treasuryWalletBalance))
    );
    const premiumRevenue = Math.max(0, roundSol(snapshot.premiumRevenue ?? 0));
    const reserveRevenue = Math.max(0, roundSol(snapshot.reserveRevenue ?? 0));
    const protocolRevenue = Math.max(0, roundSol(snapshot.protocolRevenue ?? 0));
    const tradingFeeRevenue = Math.max(0, roundSol(snapshot.tradingFeeRevenue ?? 0));

    return {
      ...snapshot,
      treasuryWalletBalance,
      deployedToYield,
      availablePayoutLiquidity,
      premiumRevenue,
      reserveRevenue,
      protocolRevenue,
      tradingFeeRevenue,
      totalTreasuryBalance: roundSol(treasuryWalletBalance + deployedToYield)
    } satisfies VaultSnapshot;
  }

  async getVaultSnapshot() {
    const snapshot = await this.store.getVault();
    const onChainBalance = await this.quicknode.getTreasuryBalance(
      this.env.TREASURY_WALLET
    );
    const treasuryWalletBalance =
      snapshot.deployedToYield > 0 || onChainBalance <= 0
        ? snapshot.treasuryWalletBalance
        : roundSol(onChainBalance);

    const merged = this.normalizeSnapshot({
      ...snapshot,
      treasuryWalletBalance
    });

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
      protocolRevenue: vault.protocolRevenue,
      yieldGenerated: vault.yieldGenerated,
      availablePayoutLiquidity: vault.availablePayoutLiquidity
    };
  }

  async getLiquidityPosition(wallet: string): Promise<LiquidityPositionSnapshot> {
    const history = await this.store.getHistory(wallet);
    const depositedAmount = Math.max(
      0,
      roundSol(
        history.reduce((total, item) => {
          if (item.wallet !== wallet || item.status !== "confirmed") {
            return total;
          }

          if (item.type === "lp_deposit") {
            return total + item.amount;
          }

          if (item.type === "lp_withdrawal") {
            return total - item.amount;
          }

          return total;
        }, 0)
      )
    );

    return {
      wallet,
      depositedAmount,
      shares: depositedAmount
    };
  }

  async applyVaultAction(input: VaultActionInput) {
    if (input.amount <= 0) {
      throw new Error("Enter an amount greater than zero before updating vault liquidity.");
    }

    if (input.action === "withdraw") {
      const position = await this.getLiquidityPosition(input.wallet);
      if (position.depositedAmount <= 0) {
        throw new Error("This wallet does not have any deposited liquidity to withdraw.");
      }

      if (input.amount > position.depositedAmount) {
        throw new Error("Cannot withdraw more than this wallet has deposited into the LP reserve.");
      }
    }

    const snapshot = this.normalizeSnapshot(await this.store.applyVaultAction(input));
    await this.store.setVault(snapshot);
    const status =
      input.signature || input.action === "deposit" ? "confirmed" : "pending";

    await this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: input.action === "deposit" ? "lp_deposit" : "lp_withdrawal",
      token: "SOL",
      amount: input.amount,
      status,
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

  async deployToYield(input: YieldActionInput) {
    if (input.amount <= 0) {
      throw new Error("Enter an amount greater than zero before deploying treasury funds.");
    }

    const current = this.normalizeSnapshot(await this.store.getVault());
    if (input.amount > current.availablePayoutLiquidity) {
      throw new Error("Cannot deploy more than the currently available treasury liquidity.");
    }

    const provider = input.provider?.trim() || "manual";
    const next = this.normalizeSnapshot({
      ...current,
      treasuryWalletBalance: current.treasuryWalletBalance - input.amount,
      deployedToYield: current.deployedToYield + input.amount,
      availablePayoutLiquidity: current.availablePayoutLiquidity - input.amount,
      yieldProvider: provider,
      yieldVaultAddress: input.vaultAddress?.trim() || current.yieldVaultAddress,
      apy: provider.toLowerCase() === "kamino" ? current.apy : 0
    });

    await this.store.setVault(next);
    await this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "yield_deploy",
      token: "SOL",
      amount: input.amount,
      status: "confirmed",
      signature: input.signature ?? "yield-deploy",
      timestamp: new Date().toISOString(),
      description: `Manually deployed treasury capital to ${provider} yield routing`,
      wallet: input.wallet
    });

    return this.getVaultSnapshot();
  }

  async recallFromYield(input: YieldActionInput) {
    if (input.amount <= 0) {
      throw new Error("Enter an amount greater than zero before recalling treasury funds.");
    }

    const current = this.normalizeSnapshot(await this.store.getVault());
    if (input.amount > current.deployedToYield) {
      throw new Error("Cannot recall more capital than is currently deployed to yield.");
    }

    const remainingDeployed = roundSol(current.deployedToYield - input.amount);
    const next = this.normalizeSnapshot({
      ...current,
      treasuryWalletBalance: current.treasuryWalletBalance + input.amount,
      deployedToYield: remainingDeployed,
      availablePayoutLiquidity: current.availablePayoutLiquidity + input.amount,
      yieldProvider: remainingDeployed > 0 ? current.yieldProvider : null,
      yieldVaultAddress: remainingDeployed > 0 ? current.yieldVaultAddress : null,
      apy: remainingDeployed > 0 ? current.apy : 0
    });

    await this.store.setVault(next);
    await this.store.recordHistory({
      id: `HIST-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "yield_recall",
      token: "SOL",
      amount: input.amount,
      status: "confirmed",
      signature: input.signature ?? "yield-recall",
      timestamp: new Date().toISOString(),
      description: "Recalled treasury capital from manual yield routing",
      wallet: input.wallet
    });

    return this.getVaultSnapshot();
  }

  async recordClaimPayout(wallet: string, amount: number, signature: string) {
    const snapshot = this.normalizeSnapshot(await this.store.getVault());
    const next = this.normalizeSnapshot({
      ...snapshot,
      treasuryWalletBalance: Math.max(0, snapshot.treasuryWalletBalance - amount),
      availablePayoutLiquidity: Math.max(0, snapshot.availablePayoutLiquidity - amount),
      totalClaimsPaid: snapshot.totalClaimsPaid + amount
    });
    await this.store.setVault(next);

    await this.store.recordHistory({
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

  async recordPremiumRevenue(input: {
    totalPremiumAmount: number;
    reserveRevenueAmount: number;
    protocolRevenueAmount: number;
  }) {
    const snapshot = this.normalizeSnapshot(await this.store.getVault());
    const next = this.normalizeSnapshot({
      ...snapshot,
      treasuryWalletBalance:
        snapshot.treasuryWalletBalance + input.totalPremiumAmount,
      availablePayoutLiquidity:
        snapshot.availablePayoutLiquidity + input.reserveRevenueAmount,
      premiumRevenue: snapshot.premiumRevenue + input.totalPremiumAmount,
      reserveRevenue: snapshot.reserveRevenue + input.reserveRevenueAmount,
      protocolRevenue: snapshot.protocolRevenue + input.protocolRevenueAmount
    });

    await this.store.setVault(next);
    return next;
  }

  async recordTradeRevenue(input: {
    totalFeeAmount: number;
    reserveRevenueAmount: number;
    protocolRevenueAmount: number;
  }) {
    const snapshot = this.normalizeSnapshot(await this.store.getVault());
    const next = this.normalizeSnapshot({
      ...snapshot,
      treasuryWalletBalance: snapshot.treasuryWalletBalance + input.totalFeeAmount,
      availablePayoutLiquidity:
        snapshot.availablePayoutLiquidity + input.reserveRevenueAmount,
      reserveRevenue: snapshot.reserveRevenue + input.reserveRevenueAmount,
      protocolRevenue: snapshot.protocolRevenue + input.protocolRevenueAmount,
      tradingFeeRevenue: snapshot.tradingFeeRevenue + input.totalFeeAmount
    });

    await this.store.setVault(next);
    return next;
  }
}
