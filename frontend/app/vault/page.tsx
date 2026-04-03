"use client";

import { useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Coins, Landmark, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

import { StatCard } from "@/components/stat-card";
import { VaultPerformance } from "@/components/vault-performance";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { demoVault } from "@/lib/demo-data";
import { formatSol, shortAddress } from "@/lib/format";

export default function VaultPage() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58() ?? "guest";
  const { data: vault } = usePollingQuery(() => api.getVault(), demoVault, 15000);
  const [depositAmount, setDepositAmount] = useState(5);
  const [withdrawAmount, setWithdrawAmount] = useState(2);

  const handleDeposit = async () => {
    if (!wallet.publicKey || !wallet.sendTransaction) {
      toast.error("Connect Solflare before depositing liquidity.");
      return;
    }

    try {
      const { SystemProgram, Transaction, PublicKey } = await import("@solana/web3.js");
      const latestBlockhash = await connection.getLatestBlockhash("confirmed");
      const transaction = new Transaction({
        feePayer: wallet.publicKey,
        blockhash: latestBlockhash.blockhash,
        lastValidBlockHeight: latestBlockhash.lastValidBlockHeight
      });

      transaction.add(
        SystemProgram.transfer({
          fromPubkey: wallet.publicKey,
          toPubkey: new PublicKey(
            process.env.NEXT_PUBLIC_TREASURY_WALLET ??
              "11111111111111111111111111111111"
          ),
          lamports: Math.round(depositAmount * LAMPORTS_PER_SOL)
        })
      );

      const signature = await wallet.sendTransaction(transaction, connection);
      await connection.confirmTransaction(signature, "confirmed");
      await api.submitVaultAction({
        wallet: wallet.publicKey.toBase58(),
        amount: depositAmount,
        action: "deposit",
        signature
      });
      toast.success("LP deposit submitted successfully.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Deposit failed.");
    }
  };

  const handleWithdraw = async () => {
    const result = await api.submitVaultAction({
      wallet: walletAddress,
      amount: withdrawAmount,
      action: "withdraw"
    });
    toast.success(result.message);
  };

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Treasury command center</p>
          <h1>Vault / LP Pool</h1>
          <p className="hero-text">
            Monitor capital efficiency, payout liquidity, and Kamino-aligned
            yield potential from the ShieldFi reserve stack.
          </p>
        </div>
        <span className="live-pill">Operator {shortAddress(walletAddress)}</span>
      </section>

      <section className="stat-grid">
        <StatCard
          label="Treasury balance"
          value={formatSol(vault.totalTreasuryBalance)}
          helper="Total collateral under management"
        />
        <StatCard
          label="Kamino APY"
          value={`${vault.apy.toFixed(2)}%`}
          helper="Illustrative yield routing from reserve capital"
          accent="amber"
        />
        <StatCard
          label="Claims paid"
          value={formatSol(vault.totalClaimsPaid)}
          helper="Historical downside protection settlements"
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
          <button type="button" className="primary-button" onClick={handleDeposit}>
            <Landmark size={18} />
            <span>Deposit Liquidity</span>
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
          <button type="button" className="secondary-button" onClick={handleWithdraw}>
            <span>Request Withdrawal</span>
          </button>
        </article>
      </section>
    </div>
  );
}

