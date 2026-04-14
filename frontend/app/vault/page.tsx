"use client";

import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { ArrowRightLeft, Coins, Landmark, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { StatCard } from "@/components/stat-card";
import { VaultPerformance } from "@/components/vault-performance";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { EMPTY_VAULT } from "@/lib/empty-state";
import { formatSol, shortAddress } from "@/lib/format";
import {
  buildTreasuryTransferTransaction,
  buildDepositLiquidityTransaction,
  buildWithdrawLiquidityTransaction,
  getSimulationErrorMessage,
  isTreasuryVaultReady,
} from "@/lib/shieldfi-client";

export default function VaultPage() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();
  const {
    data: vault,
    refetch: refetchVault
  } = usePollingQuery(
    () => api.getVault(),
    EMPTY_VAULT,
    15000
  );
  const {
    data: position,
    refetch: refetchPosition
  } = usePollingQuery(
    () => api.getVaultPosition(walletAddress),
    null,
    15000,
    [walletAddress]
  );
  const [depositAmount, setDepositAmount] = useState(5);
  const [withdrawAmount, setWithdrawAmount] = useState(2);
  const [yieldDeployAmount, setYieldDeployAmount] = useState(25);
  const [yieldRecallAmount, setYieldRecallAmount] = useState(10);
  const [yieldProvider, setYieldProvider] = useState("kamino");
  const [yieldVaultAddress, setYieldVaultAddress] = useState("");
  const [isDepositing, setIsDepositing] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [isDeployingYield, setIsDeployingYield] = useState(false);
  const [isRecallingYield, setIsRecallingYield] = useState(false);

  const handleDeposit = async () => {
    if (!wallet.publicKey || !wallet.sendTransaction) {
      toast.error("Connect Solflare before depositing liquidity.");
      return;
    }

    if (depositAmount <= 0) {
      toast.error("Enter a deposit amount greater than zero.");
      return;
    }

    setIsDepositing(true);

    try {
      const walletAddress = wallet.publicKey.toBase58();
      const onChainReady = await isTreasuryVaultReady(connection);
      const transaction = onChainReady
        ? await buildDepositLiquidityTransaction(
            connection,
            wallet.publicKey,
            depositAmount
          )
        : await buildTreasuryTransferTransaction(
            connection,
            wallet.publicKey,
            depositAmount
          );
      const simulation = await connection.simulateTransaction(transaction);
      if (simulation.value.err) {
        throw new Error(getSimulationErrorMessage(simulation.value.logs));
      }

      const signature = await wallet.sendTransaction(transaction, connection);
      await connection.confirmTransaction(signature, "confirmed");

      try {
        await api.depositVault({
          wallet: walletAddress,
          amount: depositAmount,
          action: "deposit",
          signature
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Backend sync failed.";
        toast.error(
          `Deposit was confirmed, but the backend did not record it: ${message}`
        );
        return;
      }

      void refetchVault();
      void refetchPosition();
      toast.success(
        onChainReady
          ? "LP deposit confirmed on-chain."
          : "Treasury transfer confirmed and deposit recorded."
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Deposit failed.");
    } finally {
      setIsDepositing(false);
    }
  };

  const handleWithdraw = async () => {
    if (!wallet.publicKey || !wallet.sendTransaction) {
      toast.error("Connect Solflare before withdrawing liquidity.");
      return;
    }

    if (withdrawAmount <= 0) {
      toast.error("Enter a withdrawal amount greater than zero.");
      return;
    }

    if (withdrawAmount > (position?.depositedAmount ?? 0)) {
      toast.error("Withdraw amount exceeds your recorded LP position.");
      return;
    }

    setIsWithdrawing(true);

    try {
      const onChainReady = await isTreasuryVaultReady(connection);
      if (!onChainReady) {
        throw new Error(
          "ShieldFi treasury is not initialized on-chain yet, so withdrawals are unavailable right now."
        );
      }

      const transaction = await buildWithdrawLiquidityTransaction(
        connection,
        wallet.publicKey,
        withdrawAmount
      );
      const simulation = await connection.simulateTransaction(transaction);
      if (simulation.value.err) {
        throw new Error(getSimulationErrorMessage(simulation.value.logs));
      }

      const signature = await wallet.sendTransaction(transaction, connection);
      await connection.confirmTransaction(signature, "confirmed");

      try {
        await api.withdrawVault({
          wallet: wallet.publicKey.toBase58(),
          amount: withdrawAmount,
          action: "withdraw",
          signature
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Backend sync failed.";
        toast.error(
          `Withdrawal was confirmed, but the backend did not record it: ${message}`
        );
        return;
      }

      void refetchVault();
      void refetchPosition();
      toast.success("LP withdrawal confirmed on-chain.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Withdrawal failed.");
    } finally {
      setIsWithdrawing(false);
    }
  };

  const handleDeployYield = async () => {
    if (!walletAddress) {
      toast.error("Connect Solflare before routing treasury capital to yield.");
      return;
    }

    if (yieldDeployAmount <= 0) {
      toast.error("Enter a deployment amount greater than zero.");
      return;
    }

    setIsDeployingYield(true);

    try {
      const response = await api.deployYield({
        wallet: walletAddress,
        amount: yieldDeployAmount,
        provider: yieldProvider.trim() || undefined,
        vaultAddress: yieldVaultAddress.trim() || undefined
      });
      void refetchVault();
      toast.success(response.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Yield deployment failed.");
    } finally {
      setIsDeployingYield(false);
    }
  };

  const handleRecallYield = async () => {
    if (!walletAddress) {
      toast.error("Connect Solflare before recalling treasury capital.");
      return;
    }

    if (yieldRecallAmount <= 0) {
      toast.error("Enter a recall amount greater than zero.");
      return;
    }

    setIsRecallingYield(true);

    try {
      const response = await api.recallYield({
        wallet: walletAddress,
        amount: yieldRecallAmount
      });
      void refetchVault();
      toast.success(response.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Yield recall failed.");
    } finally {
      setIsRecallingYield(false);
    }
  };

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Treasury command center</p>
          <h1>Vault / LP Pool</h1>
          <p className="hero-text">
            Treasury capital stays in the reserve wallet by default. When you
            want yield, deploy it manually to a named vault and recall it
            before you need extra payout liquidity.
          </p>
        </div>
        <span className="live-pill">Operator {shortAddress(walletAddress)}</span>
      </section>

      <section className="stat-grid">
        <StatCard
          label="Treasury assets"
          value={formatSol(vault.totalTreasuryBalance)}
          helper="Total treasury capital across the reserve wallet and manual yield deployments"
        />
        <StatCard
          label="Treasury wallet"
          value={formatSol(vault.treasuryWalletBalance)}
          helper="Capital still sitting inside the ShieldFi treasury wallet"
          accent="amber"
        />
        <StatCard
          label="Deployed to yield"
          value={formatSol(vault.deployedToYield)}
          helper={
            vault.yieldProvider
              ? `Treasury capital manually routed to ${vault.yieldProvider}`
              : "No treasury capital is currently deployed into an external yield venue"
          }
          accent="cyan"
        />
        <StatCard
          label="Available liquidity"
          value={formatSol(vault.availablePayoutLiquidity)}
          helper="Payout capacity still available for active and future policies"
        />
        <StatCard
          label="Your LP position"
          value={formatSol(position?.depositedAmount ?? 0)}
          helper="Connected wallet deposit balance recorded in its LP account"
          accent="cyan"
        />
      </section>

      <VaultPerformance snapshot={vault} />

      <section className="vault-action-grid">
        <article className="data-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">LP capital</p>
              <h2>Deposit into the reserve</h2>
            </div>
            <Coins size={20} />
          </div>
          <label className="field">
            <span>Deposit amount (SOL)</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={depositAmount}
              onChange={(event) => setDepositAmount(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className="primary-button"
            onClick={handleDeposit}
            disabled={isDepositing}
          >
            <Landmark size={18} />
            <span>{isDepositing ? "Depositing..." : "Deposit Liquidity"}</span>
          </button>
        </article>

        <article className="data-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">LP redemption</p>
              <h2>Withdraw from the reserve</h2>
            </div>
            <TrendingUp size={20} />
          </div>
          <label className="field">
            <span>Withdraw amount (SOL)</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={withdrawAmount}
              onChange={(event) => setWithdrawAmount(Number(event.target.value))}
            />
          </label>
          <p>
            Wallet balance recorded in the LP account:{" "}
            {formatSol(position?.depositedAmount ?? 0)}
          </p>
          <button
            type="button"
            className="secondary-button"
            onClick={handleWithdraw}
            disabled={isWithdrawing || (position?.depositedAmount ?? 0) <= 0}
          >
            <span>{isWithdrawing ? "Withdrawing..." : "Withdraw Liquidity"}</span>
          </button>
        </article>
      </section>

      <section className="vault-action-grid">
        <article className="data-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Manual yield routing</p>
              <h2>Deploy treasury to a vault</h2>
            </div>
            <ArrowRightLeft size={20} />
          </div>
          <p className="hero-text">
            This records an operator decision to move treasury capital out of
            the idle reserve and into a yield venue. It updates ShieldFi&apos;s
            treasury accounting even before a protocol-specific executor is wired in.
          </p>
          <label className="field">
            <span>Yield provider</span>
            <input
              type="text"
              value={yieldProvider}
              onChange={(event) => setYieldProvider(event.target.value)}
              placeholder="kamino"
            />
          </label>
          <label className="field">
            <span>Vault address or reference</span>
            <input
              type="text"
              value={yieldVaultAddress}
              onChange={(event) => setYieldVaultAddress(event.target.value)}
              placeholder="Optional vault address"
            />
          </label>
          <label className="field">
            <span>Deploy amount (SOL)</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={yieldDeployAmount}
              onChange={(event) => setYieldDeployAmount(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className="primary-button"
            onClick={handleDeployYield}
            disabled={isDeployingYield}
          >
            <ArrowRightLeft size={18} />
            <span>{isDeployingYield ? "Deploying..." : "Deploy Treasury to Yield"}</span>
          </button>
        </article>

        <article className="data-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Liquidity recall</p>
              <h2>Bring treasury capital back</h2>
            </div>
            <TrendingUp size={20} />
          </div>
          <p>
            Current destination:{" "}
            {vault.yieldProvider ? `${vault.yieldProvider}` : "Not deployed"}
          </p>
          <p>
            Vault reference:{" "}
            {vault.yieldVaultAddress ? vault.yieldVaultAddress : "Not set"}
          </p>
          <p>
            Capital currently deployed to yield: {formatSol(vault.deployedToYield)}
          </p>
          <label className="field">
            <span>Recall amount (SOL)</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={yieldRecallAmount}
              onChange={(event) => setYieldRecallAmount(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className="secondary-button"
            onClick={handleRecallYield}
            disabled={isRecallingYield || vault.deployedToYield <= 0}
          >
            <span>{isRecallingYield ? "Recalling..." : "Recall Treasury from Yield"}</span>
          </button>
        </article>
      </section>
    </div>
  );
}
