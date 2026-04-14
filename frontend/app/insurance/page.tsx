"use client";

import { useWallet } from "@solana/wallet-adapter-react";

import { PolicyTable } from "@/components/policy-table";
import { ProtectionForm } from "@/components/protection-form";
import { StatCard } from "@/components/stat-card";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { EMPTY_POLICIES, EMPTY_STATS } from "@/lib/empty-state";
import { formatCompact, formatCurrency, formatSol, shortAddress } from "@/lib/format";

export default function InsurancePage() {
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();
  const { data: stats } = usePollingQuery(() => api.getStats(), EMPTY_STATS, 15_000);
  const { data: policies } = usePollingQuery(
    () => api.getPolicies(walletAddress),
    EMPTY_POLICIES,
    15_000,
    [walletAddress]
  );

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Risk layer</p>
          <h1>Insurance</h1>
          <p className="hero-text">
            Buy downside protection, inspect live policy coverage, and monitor
            how much reserve liquidity is currently available for future claims.
          </p>
        </div>
        <span className="live-pill">Wallet {shortAddress(walletAddress)}</span>
      </section>

      <section className="stat-grid">
        <StatCard
          label="Active policies"
          value={formatCompact(policies.length)}
          helper="Live covers currently linked to this wallet"
        />
        <StatCard
          label="Premium revenue"
          value={formatSol(stats.premiumRevenue)}
          helper="Gross premium volume recorded across ShieldFi protection"
          accent="amber"
        />
        <StatCard
          label="Available reserve"
          value={formatSol(stats.availablePayoutLiquidity)}
          helper="Capital that remains available for future protection payouts"
          accent="cyan"
        />
        <StatCard
          label="Live SOL price"
          value={formatCurrency(stats.solPrice)}
          helper="Current mark used by live policy monitoring"
        />
      </section>

      <ProtectionForm />
      <PolicyTable policies={policies} />
    </div>
  );
}
