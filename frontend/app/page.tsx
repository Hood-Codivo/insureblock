"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, ShieldCheck, Wallet2 } from "lucide-react";

import { StatCard } from "@/components/stat-card";
import { WalletButton } from "@/components/wallet-button";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { demoStats } from "@/lib/demo-data";
import { formatCompact, formatCurrency, formatSol } from "@/lib/format";

export default function LandingPage() {
  const { data: stats } = usePollingQuery(() => api.getStats(), demoStats, 15000);

  return (
    <div className="stack-layout">
      <section className="hero-grid">
        <div className="hero-copy">
          <p className="eyebrow">Solana crash protection infrastructure</p>
          <h1>Insure token downside without exiting your position.</h1>
          <p className="hero-text">
            ShieldFi gives traders and investors programmable protection against
            sharp token drawdowns using on-chain treasury liquidity, live policy
            monitoring, and wallet-native execution.
          </p>

          <div className="hero-actions">
            <Link href="/protect" className="primary-button">
              <ShieldCheck size={18} />
              <span>Protect My Assets</span>
            </Link>
            <WalletButton />
          </div>

          <div className="hero-features">
            <div>
              <Wallet2 size={18} />
              <span>Solflare-first onboarding and signing</span>
            </div>
            <div>
              <BarChart3 size={18} />
              <span>QuickNode-backed live policy and treasury telemetry</span>
            </div>
          </div>
        </div>

        <div className="hero-panel">
          <div className="hero-metric">
            <span>Live SOL Price</span>
            <strong>{formatCurrency(stats.solPrice)}</strong>
          </div>
          <div className="hero-metric">
            <span>Available payout liquidity</span>
            <strong>{formatSol(stats.availablePayoutLiquidity)}</strong>
          </div>
          <div className="hero-metric">
            <span>Premium revenue</span>
            <strong>{formatSol(stats.premiumRevenue)}</strong>
          </div>
          <div className="hero-snapshot">
            <p>72h protection on 10 SOL at a 30% threshold</p>
            <div className="snapshot-value">
              <span>Indicative quote</span>
              <strong>0.54 SOL premium</strong>
            </div>
            <Link href="/protect" className="text-link">
              Build your policy <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="stat-grid">
        <StatCard
          label="Protocol TVL"
          value={formatSol(stats.tvl)}
          helper="Active treasury + LP capital available for settlements"
        />
        <StatCard
          label="Active policies"
          value={formatCompact(stats.activePolicies)}
          helper="Open downside protection positions monitored in real time"
          accent="amber"
        />
        <StatCard
          label="Claims paid"
          value={formatSol(stats.totalClaimsPaid)}
          helper="On-chain insurance settlements executed from the treasury"
          accent="cyan"
        />
      </section>

      <section className="feature-grid">
        <article className="feature-card">
          <p className="eyebrow">QuickNode core</p>
          <h2>Low-latency reads, monitoring, and settlement checks</h2>
          <p>
            ShieldFi routes policy lifecycle monitoring, treasury balance reads,
            and wallet history retrieval through QuickNode RPC and websocket flows.
          </p>
        </article>
        <article className="feature-card">
          <p className="eyebrow">Solflare UX</p>
          <h2>Wallet-native insurance checkout</h2>
          <p>
            Users can connect, simulate, sign, and inspect policy purchases
            without leaving the dashboard, with mobile-friendly deep linking built in.
          </p>
        </article>
        <article className="feature-card">
          <p className="eyebrow">Kamino treasury layer</p>
          <h2>Idle capital routed toward productive yield</h2>
          <p>
            Treasury metrics are shaped for yield management, payout liquidity
            visibility, and future vault routing through Kamino strategies.
          </p>
        </article>
      </section>
    </div>
  );
}

