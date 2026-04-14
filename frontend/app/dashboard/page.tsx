"use client";

import { useWallet } from "@solana/wallet-adapter-react";

import { PolicyTable } from "@/components/policy-table";
import { StatCard } from "@/components/stat-card";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { EMPTY_POLICIES, EMPTY_STATS } from "@/lib/empty-state";
import { formatCompact, formatCurrency, formatSol, shortAddress } from "@/lib/format";

export default function DashboardPage() {
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();
  const { data: stats } = usePollingQuery(() => api.getStats(), EMPTY_STATS, 15000);

  const { data: policies } = usePollingQuery(
    () => api.getPolicies(walletAddress),
    EMPTY_POLICIES,
    15000,
    [walletAddress]
  );

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Policy operations</p>
          <h1>Dashboard</h1>
          <p className="hero-text">
            Track open coverage, claim readiness, and treasury solvency from a
            single trader-focused console.
          </p>
        </div>
        <span className="live-pill">Wallet {shortAddress(walletAddress)}</span>
      </section>

      <section className="stat-grid">
        <StatCard
          label="Live SOL price"
          value={formatCurrency(stats.solPrice)}
          helper="Protection quotes refresh from the live backend pricing feed"
        />
        <StatCard
          label="Policies tracked"
          value={formatCompact(policies.length)}
          helper="Policies currently recorded for this wallet"
          accent="amber"
        />
        <StatCard
          label="Premium revenue"
          value={formatSol(stats.premiumRevenue)}
          helper="Premium income recorded across purchased protection"
          accent="cyan"
        />
      </section>

      <PolicyTable policies={policies} />
    </div>
  );
}
