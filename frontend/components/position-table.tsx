"use client";

import clsx from "clsx";

import { formatCurrency } from "@/lib/format";
import type { PortfolioPosition } from "@/lib/types";

export function PositionTable({ positions }: { positions: PortfolioPosition[] }) {
  return (
    <div className="data-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Tracked exposure</p>
          <h2>Portfolio positions</h2>
        </div>
      </div>

      <div className="table-scroll">
        <table className="shield-table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Quantity</th>
              <th>Avg entry</th>
              <th>Mark</th>
              <th>Value</th>
              <th>PnL</th>
              <th>Protected</th>
            </tr>
          </thead>
          <tbody>
            {positions.length === 0 && (
              <tr>
                <td colSpan={7}>No tracked spot exposure yet. Execute a trade to populate this view.</td>
              </tr>
            )}
            {positions.map((position) => (
              <tr key={position.symbol}>
                <td>{position.symbol}</td>
                <td>{position.quantity.toFixed(4)}</td>
                <td>{formatCurrency(position.averageEntryPrice)}</td>
                <td>{formatCurrency(position.marketPrice)}</td>
                <td>{formatCurrency(position.marketValueUsd)}</td>
                <td>
                  <span
                    className={clsx(
                      "pnl-chip",
                      position.pnlUsd >= 0 ? "positive" : "negative",
                    )}
                  >
                    {formatCurrency(position.pnlUsd)} ({position.pnlPct.toFixed(2)}%)
                  </span>
                </td>
                <td>{formatCurrency(position.protectedValueUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
