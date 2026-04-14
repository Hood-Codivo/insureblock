"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ShieldCheck, WalletCards } from "lucide-react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { toast } from "sonner";

import { api } from "@/lib/api";
import { createEmptyQuote } from "@/lib/empty-state";
import { formatCurrency, formatSol, shortAddress } from "@/lib/format";
import {
  buildPremiumPaymentTransaction,
  getSimulationErrorMessage,
  isTreasuryVaultReady,
  prepareProtectionPurchase,
} from "@/lib/shieldfi-client";
import {
  buildSolflareBrowseUrl,
  getCurrentAppUrl,
  isMobileDevice,
} from "@/lib/solflare";
import type { PricingQuote } from "@/lib/types";

const durations = [
  { label: "24h", value: 24 },
  { label: "48h", value: 48 },
  { label: "72h", value: 72 },
  { label: "7d", value: 168 },
];

export function ProtectionForm() {
  const router = useRouter();
  const { connection } = useConnection();
  const wallet = useWallet();
  const [token, setToken] = useState("SOL");
  const [amount, setAmount] = useState(10);
  const [durationHours, setDurationHours] = useState(72);
  const [downsidePercent, setDownsidePercent] = useState(30);
  const [quote, setQuote] = useState<PricingQuote>(
    createEmptyQuote({
      token: "SOL",
      amount: 10,
      durationHours: 72,
      downsidePercent: 30,
    }),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    void api
      .getQuote({
        token,
        amount,
        durationHours,
        downsidePercent,
      })
      .then((next) => {
        if (active) {
          setQuote(next);
        }
      })
      .catch(() => {
        if (active) {
          setQuote(
            createEmptyQuote({
              token,
              amount,
              durationHours,
              downsidePercent,
            }),
          );
        }
      });

    return () => {
      active = false;
    };
  }, [amount, downsidePercent, durationHours, token]);

  const handlePurchase = async () => {
    if (!wallet.publicKey || !wallet.sendTransaction) {
      toast.error("Connect Solflare before buying protection.");
      return;
    }

    if (quote.currentPrice <= 0) {
      toast.error("Wait for a live quote before buying protection.");
      return;
    }

    setIsSubmitting(true);

    try {
      const walletAddress = wallet.publicKey.toBase58();
      const onChainReady = await isTreasuryVaultReady(connection);
      let signature: string;
      let policyId: string | undefined;

      if (onChainReady) {
        const { transaction, policyAddress } = await prepareProtectionPurchase(
          connection,
          wallet.publicKey,
          quote,
        );
        const simulation = await connection.simulateTransaction(transaction);
        if (simulation.value.err) {
          throw new Error(getSimulationErrorMessage(simulation.value.logs));
        }

        signature = await wallet.sendTransaction(transaction, connection);
        await connection.confirmTransaction(signature, "confirmed");
        policyId = policyAddress.toBase58();
      } else {
        const transaction = await buildPremiumPaymentTransaction(
          connection,
          wallet.publicKey,
          quote.premium,
        );
        const simulation = await connection.simulateTransaction(transaction);
        if (simulation.value.err) {
          throw new Error(getSimulationErrorMessage(simulation.value.logs));
        }

        signature = await wallet.sendTransaction(transaction, connection);
        await connection.confirmTransaction(signature, "confirmed");
      }

      await api.createPolicy({
        wallet: walletAddress,
        quote,
        signature,
        policyId,
      });

      toast.success(
        onChainReady
          ? "Protection purchased successfully."
          : "Premium paid to the treasury and policy recorded.",
      );
      router.push("/dashboard");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Purchase failed unexpectedly.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const mobileSolflareUrl = buildSolflareBrowseUrl(
    getCurrentAppUrl("/protect"),
  );

  return (
    <section className="protect-grid">
      <article className="data-card form-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Structured downside protection</p>
            <h1>Buy cover for volatile positions</h1>
          </div>
          <span className="live-pill">
            Wallet {shortAddress(wallet.publicKey?.toBase58())}
          </span>
        </div>

        <div className="field-grid">
          <label className="field">
            <span>Token</span>
            <select
              value={token}
              onChange={(event) => setToken(event.target.value)}
            >
              <option value="SOL">SOL</option>
            </select>
          </label>

          <label className="field">
            <span>Amount to protect</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
            />
          </label>
        </div>

        <div className="duration-row">
          {durations.map((option) => (
            <button
              key={option.value}
              type="button"
              className={
                option.value === durationHours ? "chip active" : "chip"
              }
              onClick={() => setDurationHours(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <label className="field">
          <span>Downside threshold: {downsidePercent}%</span>
          <input
            type="range"
            min={10}
            max={50}
            step={5}
            value={downsidePercent}
            onChange={(event) => setDownsidePercent(Number(event.target.value))}
          />
        </label>

        <div className="quote-grid">
          <div className="quote-line">
            <span>Current price</span>
            <strong>{formatCurrency(quote.currentPrice)}</strong>
          </div>
          <div className="quote-line">
            <span>Trigger price</span>
            <strong>{formatCurrency(quote.triggerPrice)}</strong>
          </div>
          <div className="quote-line">
            <span>Premium cost</span>
            <strong>{formatSol(quote.premium, 3)}</strong>
          </div>
          <div className="quote-line">
            <span>Max payout</span>
            <strong>{formatSol(quote.maxPayout, 3)}</strong>
          </div>
          <div className="quote-line">
            <span>Risk factor</span>
            <strong>{quote.riskFactor.toFixed(4)}</strong>
          </div>
          <div className="quote-line">
            <span>Duration multiplier</span>
            <strong>{quote.durationMultiplier.toFixed(2)}x</strong>
          </div>
        </div>

        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={handlePurchase}
            disabled={isSubmitting || quote.currentPrice <= 0}
          >
            <ShieldCheck size={18} />
            <span>
              {isSubmitting
                ? "Submitting..."
                : quote.currentPrice > 0
                  ? "Buy Protection"
                  : "Fetching Live Quote..."}
            </span>
          </button>
          <Link href="/dashboard" className="secondary-button">
            <WalletCards size={18} />
            <span>View Active Policies</span>
          </Link>
        </div>

        {isMobileDevice() && (
          <a className="mobile-callout" href={mobileSolflareUrl}>
            Open this flow in Solflare mobile
          </a>
        )}
      </article>

      <aside className="stack-panel">
        <article className="insight-card">
          <p className="eyebrow">Protection thesis</p>
          <h2>72-hour crash insurance for directional traders</h2>
          <p>
            ShieldFi prices policies from notional size, duration, and downside
            threshold so traders can cap losses while keeping upside exposure.
          </p>
        </article>

        <article className="insight-card warning">
          <AlertTriangle size={20} />
          <div>
            <h3>Purchase routing</h3>
            <p>
              ShieldFi uses the live devnet program when the treasury account
              is available. If not, ShieldFi falls back to a signed premium
              transfer into the treasury wallet before recording the policy.
            </p>
          </div>
        </article>
      </aside>
    </section>
  );
}
