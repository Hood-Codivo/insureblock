import clsx from "clsx";

import { formatSol, shortAddress } from "@/lib/format";
import type { HistoryItem } from "@/lib/types";

export function TransactionTable({ items }: { items: HistoryItem[] }) {
  return (
    <div className="data-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Wallet activity</p>
          <h2>Purchases, payouts, and treasury flows</h2>
        </div>
      </div>

      <div className="table-scroll">
        <table className="shield-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Amount</th>
              <th>Description</th>
              <th>Status</th>
              <th>Signature</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr>
                <td colSpan={6}>
                  No ShieldFi activity found for this wallet yet.
                </td>
              </tr>
            )}
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.type.replace("_", " ")}</td>
                <td>{formatSol(item.amount, 3)}</td>
                <td>{item.description}</td>
                <td>
                  <span className={clsx("status-pill", item.status)}>
                    {item.status}
                  </span>
                </td>
                <td title={item.signature}>{shortAddress(item.signature)}</td>
                <td>{new Date(item.timestamp).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
