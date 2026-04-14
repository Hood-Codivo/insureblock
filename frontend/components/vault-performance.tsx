"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { formatSol } from "@/lib/format";
import type { VaultSnapshot } from "@/lib/types";

export function VaultPerformance({ snapshot }: { snapshot: VaultSnapshot }) {
  const deployedLabel = snapshot.yieldProvider
    ? `Deployed to ${snapshot.yieldProvider}`
    : "Deployed to yield";

  if (snapshot.chart.length === 0) {
    return (
      <div className="data-card chart-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">On-chain treasury overview</p>
            <h2>Historical yield data is not tracked by the current program</h2>
          </div>
        </div>

        <p className="hero-text">
          ShieldFi&apos;s deployed program exposes live treasury balances, premium
          revenue, and claims paid. Time-series yield metrics will appear once a
          dedicated analytics layer is wired in.
        </p>

        <div className="vault-signal-grid">
          <div>
            <p className="mini-label">Available liquidity</p>
            <strong>{formatSol(snapshot.availablePayoutLiquidity)}</strong>
          </div>
          <div>
            <p className="mini-label">Treasury wallet</p>
            <strong>{formatSol(snapshot.treasuryWalletBalance)}</strong>
          </div>
          <div>
            <p className="mini-label">{deployedLabel}</p>
            <strong>{formatSol(snapshot.deployedToYield)}</strong>
          </div>
          <div>
            <p className="mini-label">Treasury TVL</p>
            <strong>{formatSol(snapshot.totalTreasuryBalance)}</strong>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="data-card chart-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">On-chain treasury overview</p>
          <h2>Vault performance and payout resilience</h2>
        </div>
      </div>

      <div className="chart-shell">
        <ResponsiveContainer width="100%" height={320}>
          <AreaChart data={snapshot.chart}>
            <defs>
              <linearGradient id="tvlGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00d7a8" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#00d7a8" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="yieldGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffb84d" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#ffb84d" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(154, 169, 193, 0.08)" vertical={false} />
            <XAxis dataKey="label" stroke="#93a6c2" />
            <YAxis stroke="#93a6c2" />
            <Tooltip
              contentStyle={{
                background: "#0f1726",
                border: "1px solid rgba(154, 169, 193, 0.12)",
                borderRadius: 16
              }}
            />
            <Area
              type="monotone"
              dataKey="tvl"
              stroke="#00d7a8"
              strokeWidth={2}
              fill="url(#tvlGradient)"
              name="TVL"
            />
            <Area
              type="monotone"
              dataKey="yield"
              stroke="#ffb84d"
              strokeWidth={2}
              fill="url(#yieldGradient)"
              name="Yield"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="vault-signal-grid">
        <div>
          <p className="mini-label">Treasury wallet</p>
          <strong>{formatSol(snapshot.treasuryWalletBalance)}</strong>
        </div>
        <div>
          <p className="mini-label">{deployedLabel}</p>
          <strong>{formatSol(snapshot.deployedToYield)}</strong>
        </div>
        <div>
          <p className="mini-label">Net APY</p>
          <strong>{snapshot.apy.toFixed(2)}%</strong>
        </div>
        <div>
          <p className="mini-label">Available liquidity</p>
          <strong>{formatSol(snapshot.availablePayoutLiquidity)}</strong>
        </div>
      </div>
    </div>
  );
}
