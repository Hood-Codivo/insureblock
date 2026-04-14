"use client";

import Link from "next/link";
import type { Route } from "next";
import { ArrowRight, BarChart3, CandlestickChart, ShieldCheck, Wallet2 } from "lucide-react";

import { StatCard } from "@/components/stat-card";
import { WalletButton } from "@/components/wallet-button";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { createEmptyQuote, EMPTY_STATS } from "@/lib/empty-state";
import { formatCompact, formatCurrency, formatSol } from "@/lib/format";

const HERO_QUOTE_REQUEST = {
  token: "SOL",
  amount: 10,
  durationHours: 72,
  downsidePercent: 30
} as const;

const TRADE_ROUTE = "/trade" as Route;
const INSURANCE_ROUTE = "/insurance" as Route;

export default function LandingPage() {
  const { data: stats } = usePollingQuery(() => api.getStats(), EMPTY_STATS, 15000);
  const { data: quote } = usePollingQuery(
    () => api.getQuote(HERO_QUOTE_REQUEST),
    createEmptyQuote(HERO_QUOTE_REQUEST),
    15000
  );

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
            <Link href={TRADE_ROUTE} className="primary-button">
              <CandlestickChart size={18} />
              <span>Open Trading Terminal</span>
            </Link>
            <Link href={INSURANCE_ROUTE} className="secondary-button">
              <ShieldCheck size={18} />
              <span>View Insurance</span>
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
              <span>Live devnet policy and treasury telemetry from ShieldFi accounts</span>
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
              <strong>{formatSol(quote.premium, 3)}</strong>
            </div>
            <Link href={TRADE_ROUTE} className="text-link">
              Trade with protection <ArrowRight size={16} />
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
          <p className="eyebrow">Execution layer</p>
          <h2>Trading terminal with routed swaps and price structure</h2>
          <p>
            The platform now exposes a dedicated trading surface with market
            candles, routed quote previews, and wallet-linked execution records
            designed for active traders instead of dashboard-only navigation.
          </p>
        </article>
        <article className="feature-card">
          <p className="eyebrow">Risk layer</p>
          <h2>Post-trade protection becomes part of execution</h2>
          <p>
            Traders can route the swap first, then immediately purchase loss
            protection on the resulting position instead of bouncing between
            separate protocols for execution and risk management.
          </p>
        </article>
        <article className="feature-card">
          <p className="eyebrow">Reserve economics</p>
          <h2>Underwriting capital, premium flow, and protocol revenue</h2>
          <p>
            ShieldFi is evolving from a single treasury page into a product with
            separated reserve accounting, trade-linked premium flow, and a
            dedicated interface for LP underwriting capital.
          </p>
        </article>
      </section>
    </div>
  );
}
