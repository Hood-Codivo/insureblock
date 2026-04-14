"use client";

import clsx from "clsx";

import { formatCurrency, shortAddress } from "@/lib/format";
import type { TradeRecord } from "@/lib/types";

export function TradeTable({ trades }: { trades: TradeRecord[] }) {
  return (
    <div className="data-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Executed swaps</p>
          <h2>Recent trading activity</h2>
        </div>
      </div>

      <div className="table-scroll">
        <table className="shield-table">
          <thead>
            <tr>
              <th>Pair</th>
              <th>Input</th>
              <th>Output</th>
              <th>Exec price</th>
              <th>Provider</th>
              <th>Status</th>
              <th>Signature</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 && (
              <tr>
                <td colSpan={8}>No executed trades have been recorded for this wallet yet.</td>
              </tr>
            )}
            {trades.map((trade) => (
              <tr key={trade.id}>
                <td>{trade.inputToken}/{trade.outputToken}</td>
                <td>{trade.inputAmount.toFixed(3)} {trade.inputToken}</td>
                <td>{trade.outputAmount.toFixed(3)} {trade.outputToken}</td>
                <td>{formatCurrency(trade.executionPrice, 4)}</td>
                <td>{trade.provider}</td>
                <td>
                  <span className={clsx("status-pill", trade.status)}>
                    {trade.status}
                  </span>
                </td>
                <td title={trade.transactionSignature}>
                  {shortAddress(trade.transactionSignature)}
                </td>
                <td>{new Date(trade.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
