"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";

import { formatCountdown, formatCurrency, formatSol } from "@/lib/format";
import type { Policy } from "@/lib/types";
import { shortAddress } from "@/lib/format";

export function PolicyTable({ policies }: { policies: Policy[] }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="data-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Live policy book</p>
          <h2>Active downside coverage</h2>
        </div>
      </div>

      <div className="table-scroll">
        <table className="shield-table">
          <thead>
            <tr>
              <th>Policy</th>
              <th>Token</th>
              <th>Protected</th>
              <th>Entry</th>
              <th>Trigger</th>
              <th>Time left</th>
              <th>Premium</th>
              <th>Max payout</th>
              <th>Live</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {policies.length === 0 && (
              <tr>
                <td colSpan={10}>
                  No protection policies found for the connected wallet yet.
                </td>
              </tr>
            )}
            {policies.map((policy) => (
              <tr key={policy.id}>
                <td title={policy.id}>{shortAddress(policy.id)}</td>
                <td>{policy.token}</td>
                <td>{formatSol(policy.protectedAmount)}</td>
                <td>{formatCurrency(policy.entryPrice)}</td>
                <td>{formatCurrency(policy.triggerPrice)}</td>
                <td>{formatCountdown(policy.expiryTimestamp)}</td>
                <td>{formatSol(policy.premiumPaid, 3)}</td>
                <td>{formatSol(policy.payoutAmount, 3)}</td>
                <td>{formatCurrency(policy.liveMarketPrice)}</td>
                <td>
                  <span className={clsx("status-pill", policy.status)}>
                    {policy.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
