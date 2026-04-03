"use client";

import { useWallet } from "@solana/wallet-adapter-react";

import { PolicyTable } from "@/components/policy-table";
import { StatCard } from "@/components/stat-card";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { demoPolicies, demoStats } from "@/lib/demo-data";
import { formatCompact, formatCurrency, formatSol, shortAddress } from "@/lib/format";

export default function DashboardPage() {
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();

  const { data: policies } = usePollingQuery(
    () => api.getPolicies(walletAddress),
    demoPolicies,
    15000
  );
  const { data: stats } = usePollingQuery(() => api.getStats(), demoStats, 15000);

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
          helper="Settlement reference refreshes from backend pricing feeds"
        />
        <StatCard
          label="Policies tracked"
          value={formatCompact(policies.length)}
          helper="Coverage positions under active expiry monitoring"
          accent="amber"
        />
        <StatCard
          label="Premium revenue"
          value={formatSol(stats.premiumRevenue)}
          helper="Protocol income routed into treasury reserves"
          accent="cyan"
        />
      </section>

      <PolicyTable policies={policies} />
    </div>
  );
}
