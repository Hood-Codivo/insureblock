"use client";

import { useWallet } from "@solana/wallet-adapter-react";

import { PositionTable } from "@/components/position-table";
import { StatCard } from "@/components/stat-card";
import { TradeTable } from "@/components/trade-table";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { EMPTY_PORTFOLIO } from "@/lib/empty-state";
import { formatCompact, formatCurrency, formatSol, shortAddress } from "@/lib/format";

export default function PortfolioPage() {
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();
  const { data: portfolio } = usePollingQuery(
    () => api.getPortfolio(walletAddress),
    EMPTY_PORTFOLIO,
    15_000,
    [walletAddress]
  );
  const snapshot = portfolio ?? EMPTY_PORTFOLIO;

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Trader command center</p>
          <h1>Portfolio</h1>
          <p className="hero-text">
            Track your executed ShieldFi swaps, current tracked exposure, and the
            amount of portfolio value already covered by active policies.
          </p>
        </div>
        <span className="live-pill">Wallet {shortAddress(walletAddress)}</span>
      </section>

      <section className="stat-grid">
        <StatCard
          label="Tracked value"
          value={formatCurrency(snapshot.totalTrackedValueUsd)}
          helper="Current marked value of tracked positions built through ShieldFi"
        />
        <StatCard
          label="Portfolio PnL"
          value={formatCurrency(snapshot.totalPnlUsd)}
          helper={`${snapshot.totalPnlPct.toFixed(2)}% performance across tracked positions`}
          accent={snapshot.totalPnlUsd >= 0 ? "mint" : "amber"}
        />
        <StatCard
          label="Protected notional"
          value={formatCurrency(snapshot.protectedNotionalUsd)}
          helper="Value currently covered by active downside protection"
          accent="cyan"
        />
        <StatCard
          label="Active policies"
          value={formatCompact(snapshot.activePolicies)}
          helper="Live insurance positions linked to this wallet"
        />
        <StatCard
          label="Executed trades"
          value={formatCompact(snapshot.tradeCount)}
          helper="Confirmed routed spot trades recorded by ShieldFi"
          accent="amber"
        />
        <StatCard
          label="LP reserve balance"
          value={formatSol(snapshot.lpPosition?.depositedAmount ?? 0)}
          helper="Connected wallet underwriting capital inside the reserve pool"
          accent="cyan"
        />
      </section>

      <PositionTable positions={snapshot.positions} />
      <TradeTable trades={snapshot.recentTrades} />
    </div>
  );
}
