"use client";

import { useWallet } from "@solana/wallet-adapter-react";

import { TransactionTable } from "@/components/transaction-table";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import { demoHistory } from "@/lib/demo-data";
import { shortAddress } from "@/lib/format";

export default function HistoryPage() {
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();
  const { data: history } = usePollingQuery(
    () => api.getHistory(walletAddress),
    demoHistory,
    15000
  );

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Transaction intelligence</p>
          <h1>History</h1>
          <p className="hero-text">
            Review protection purchases, settlements, treasury deposits, and
            wallet transactions indexed through ShieldFi services.
          </p>
        </div>
        <span className="live-pill">Wallet {shortAddress(walletAddress)}</span>
      </section>

      <TransactionTable items={history} />
    </div>
  );
}
