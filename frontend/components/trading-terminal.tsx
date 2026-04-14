"use client";

import { Buffer } from "buffer";
import {
  startTransition,
  useDeferredValue,
  useEffect,
  useState,
} from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { ArrowUpDown, ShieldCheck, Zap } from "lucide-react";
import { VersionedTransaction } from "@solana/web3.js";
import { toast } from "sonner";

import { CandlestickChart } from "@/components/candlestick-chart";
import { TradeTable } from "@/components/trade-table";
import { usePollingQuery } from "@/hooks/use-polling-query";
import { api } from "@/lib/api";
import {
  createEmptyQuote,
  createEmptyTradeQuote,
  EMPTY_MARKET,
  EMPTY_TRADES,
} from "@/lib/empty-state";
import { formatCurrency, formatSol, shortAddress } from "@/lib/format";
import {
  buildPremiumPaymentTransaction,
  getSimulationErrorMessage,
  isTreasuryVaultReady,
  prepareProtectionPurchase,
} from "@/lib/shieldfi-client";
import type {
  AssetSnapshot,
  TradeQuote,
} from "@/lib/types";

const FALLBACK_ASSETS: AssetSnapshot[] = [
  {
    symbol: "SOL",
    name: "Solana",
    mint: "So11111111111111111111111111111111111111112",
    decimals: 9,
    color: "#00d7a8",
    price: 0,
    change24h: 0,
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    decimals: 6,
    color: "#3cc6ff",
    price: 1,
    change24h: 0,
  },
];

export function TradingTerminal() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const walletAddress = wallet.publicKey?.toBase58();
  const [inputToken, setInputToken] = useState("USDC");
  const [outputToken, setOutputToken] = useState("SOL");
  const [inputAmount, setInputAmount] = useState(250);
  const [slippageBps, setSlippageBps] = useState(50);
  const [protectionEnabled, setProtectionEnabled] = useState(true);
  const [protectionDurationHours, setProtectionDurationHours] = useState(48);
  const [protectionDownsidePercent, setProtectionDownsidePercent] = useState(40);
  const [quote, setQuote] = useState<TradeQuote>(
    createEmptyTradeQuote({
      protectionQuote: createEmptyQuote({
        token: "SOL",
        amount: 0,
        durationHours: 48,
        downsidePercent: 40,
      }),
    }),
  );
  const [isQuoting, setIsQuoting] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const deferredAmount = useDeferredValue(inputAmount);
  const activeChartSymbol = inputToken === "SOL" ? "SOL" : outputToken;

  const { data: assets } = usePollingQuery(
    () => api.getTradingAssets(),
    FALLBACK_ASSETS,
    60_000
  );
  const { data: market } = usePollingQuery(
    () => api.getMarket(activeChartSymbol),
    EMPTY_MARKET,
    30_000,
    [activeChartSymbol]
  );
  const {
    data: recentTrades,
    refetch: refetchTrades,
  } = usePollingQuery(
    () => api.getTrades(walletAddress),
    EMPTY_TRADES,
    15_000,
    [walletAddress]
  );

  useEffect(() => {
    if (outputToken !== "SOL") {
      setProtectionEnabled(false);
    }
  }, [outputToken]);

  useEffect(() => {
    let active = true;

    if (deferredAmount <= 0 || inputToken === outputToken) {
      setQuote((current) => ({
        ...current,
        inputToken,
        outputToken,
        inputAmount: deferredAmount,
        expectedOutputAmount: 0,
        minimumOutputAmount: 0,
        executionPrice: 0,
        routePlan: [],
        executable: false,
        warning: null,
      }));
      return () => {
        active = false;
      };
    }

    setIsQuoting(true);

    void api
      .getTradeQuote({
        wallet: walletAddress,
        inputToken,
        outputToken,
        inputAmount: deferredAmount,
        slippageBps,
        protectionDurationHours: protectionEnabled ? protectionDurationHours : undefined,
        protectionDownsidePercent: protectionEnabled ? protectionDownsidePercent : undefined,
      })
      .then((next) => {
        if (!active) {
          return;
        }

        startTransition(() => {
          setQuote(next);
        });
      })
      .catch((error) => {
        if (!active) {
          return;
        }

        toast.error(
          error instanceof Error ? error.message : "Failed to refresh trade quote.",
        );
      })
      .finally(() => {
        if (active) {
          setIsQuoting(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    deferredAmount,
    inputToken,
    outputToken,
    protectionDownsidePercent,
    protectionDurationHours,
    protectionEnabled,
    slippageBps,
    walletAddress,
  ]);

  const handleFlipPair = () => {
    setInputToken(outputToken);
    setOutputToken(inputToken);
  };

  const handleExecute = async () => {
    if (!wallet.publicKey) {
      toast.error("Connect Solflare before executing a trade.");
      return;
    }

    if (!quote.executable) {
      toast.error(
        quote.warning ??
          "This quote is not executable right now. Refresh the quote and try again.",
      );
      return;
    }

    const needsLiveSignature = Boolean(quote.unsignedTransaction && quote.requestId);
    if (needsLiveSignature && !wallet.signTransaction) {
      toast.error("This wallet cannot sign the Jupiter swap transaction.");
      return;
    }

    if (protectionEnabled && quote.protectionQuote && !wallet.sendTransaction) {
      toast.error("This wallet cannot submit the follow-up protection transaction.");
      return;
    }

    setIsExecuting(true);

    try {
      const payload: Parameters<typeof api.executeTrade>[0] = {
        wallet: wallet.publicKey.toBase58(),
        quote,
      };

      if (needsLiveSignature && quote.unsignedTransaction) {
        const transaction = VersionedTransaction.deserialize(
          Buffer.from(quote.unsignedTransaction, "base64"),
        );
        const signed = await wallet.signTransaction!(transaction);
        payload.signedTransaction = Buffer.from(signed.serialize()).toString("base64");
      }

      const trade = await api.executeTrade(payload);
      void refetchTrades();

      if (protectionEnabled && quote.protectionQuote) {
        try {
          const onChainReady = await isTreasuryVaultReady(connection);
          let protectionSignature: string;
          let policyId: string | undefined;

          if (onChainReady) {
            const { transaction, policyAddress } = await prepareProtectionPurchase(
              connection,
              wallet.publicKey,
              quote.protectionQuote,
            );
            const simulation = await connection.simulateTransaction(transaction);
            if (simulation.value.err) {
              throw new Error(getSimulationErrorMessage(simulation.value.logs));
            }

            protectionSignature = await wallet.sendTransaction!(transaction, connection);
            await connection.confirmTransaction(protectionSignature, "confirmed");
            policyId = policyAddress.toBase58();
          } else {
            const transaction = await buildPremiumPaymentTransaction(
              connection,
              wallet.publicKey,
              quote.protectionQuote.premium,
            );
            const simulation = await connection.simulateTransaction(transaction);
            if (simulation.value.err) {
              throw new Error(getSimulationErrorMessage(simulation.value.logs));
            }

            protectionSignature = await wallet.sendTransaction!(transaction, connection);
            await connection.confirmTransaction(protectionSignature, "confirmed");
          }

          await api.createPolicy({
            wallet: wallet.publicKey.toBase58(),
            quote: quote.protectionQuote,
            signature: protectionSignature,
            tradeId: trade.id,
            policyId,
          });

          toast.success(
            trade.simulated
              ? "Trade recorded in fallback mode and protection purchased."
              : "Trade executed and protection purchased.",
          );
        } catch (error) {
          const message =
            error instanceof Error
              ? error.message
              : "Protection purchase failed unexpectedly.";
          toast.error(`Trade completed, but protection failed: ${message}`);
        }

        return;
      }

      toast.success(
        trade.simulated
          ? "Trade recorded in ShieldFi fallback mode."
          : "Trade executed successfully.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Trade execution failed.");
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="stack-layout">
      <section className="page-banner">
        <div>
          <p className="eyebrow">Execution terminal</p>
          <h1>Trade</h1>
          <p className="hero-text">
            Execute routed spot swaps, inspect live market structure, and attach
            downside protection to the trade you just opened.
          </p>
        </div>
        <span className="live-pill">Wallet {shortAddress(walletAddress)}</span>
      </section>

      <section className="trade-terminal-grid">
        <article className="data-card trade-chart-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Live market</p>
              <h2>{market.asset.symbol}/USDC structure</h2>
            </div>
            <div className="trade-meta-pill">
              <span>{formatCurrency(market.asset.price)}</span>
              <strong
                className={
                  market.asset.change24h >= 0 ? "positive-text" : "negative-text"
                }
              >
                {market.asset.change24h >= 0 ? "+" : ""}
                {market.asset.change24h.toFixed(2)}%
              </strong>
            </div>
          </div>

          <CandlestickChart candles={market.candles} />

          <div className="market-stats-grid">
            <div className="hero-metric">
              <span>24h High</span>
              <strong>{formatCurrency(market.high24h)}</strong>
            </div>
            <div className="hero-metric">
              <span>24h Low</span>
              <strong>{formatCurrency(market.low24h)}</strong>
            </div>
            <div className="hero-metric">
              <span>24h Volume</span>
              <strong>{market.volume24h.toLocaleString()}</strong>
            </div>
          </div>
        </article>

        <article className="data-card trade-form-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Routed order</p>
              <h2>Build a protected spot trade</h2>
            </div>
            <button type="button" className="chip" onClick={handleFlipPair}>
              <ArrowUpDown size={16} />
              Flip
            </button>
          </div>

          <div className="field-grid">
            <label className="field">
              <span>From asset</span>
              <select
                value={inputToken}
                onChange={(event) => setInputToken(event.target.value)}
              >
                {assets.map((asset) => (
                  <option key={asset.symbol} value={asset.symbol}>
                    {asset.symbol}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>To asset</span>
              <select
                value={outputToken}
                onChange={(event) => setOutputToken(event.target.value)}
              >
                {assets
                  .filter((asset) => asset.symbol !== inputToken)
                  .map((asset) => (
                    <option key={asset.symbol} value={asset.symbol}>
                      {asset.symbol}
                    </option>
                  ))}
              </select>
            </label>
          </div>

          <div className="field-grid">
            <label className="field">
              <span>Input amount</span>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={inputAmount}
                onChange={(event) => setInputAmount(Number(event.target.value))}
              />
            </label>

            <label className="field">
              <span>Slippage (bps)</span>
              <input
                type="number"
                min={10}
                max={300}
                step={5}
                value={slippageBps}
                onChange={(event) => setSlippageBps(Number(event.target.value))}
              />
            </label>
          </div>

          <div className="trade-quote-grid">
            <div className="quote-line">
              <span>Expected output</span>
              <strong>{quote.expectedOutputAmount.toFixed(4)} {quote.outputToken}</strong>
            </div>
            <div className="quote-line">
              <span>Minimum output</span>
              <strong>{quote.minimumOutputAmount.toFixed(4)} {quote.outputToken}</strong>
            </div>
            <div className="quote-line">
              <span>Execution price</span>
              <strong>{formatCurrency(quote.executionPrice, 4)}</strong>
            </div>
            <div className="quote-line">
              <span>Price impact</span>
              <strong>{quote.priceImpactPct.toFixed(3)}%</strong>
            </div>
          </div>

          <div className="insurance-toggle">
            <div>
              <p className="eyebrow">Trade loss protection</p>
              <h3>Protect this trade after execution</h3>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={protectionEnabled}
                disabled={outputToken !== "SOL"}
                onChange={(event) => setProtectionEnabled(event.target.checked)}
              />
              <span />
            </label>
          </div>

          {protectionEnabled && outputToken === "SOL" && quote.protectionQuote && (
            <div className="trade-insurance-box">
              <div className="field-grid">
                <label className="field">
                  <span>Protection duration (hours)</span>
                  <select
                    value={protectionDurationHours}
                    onChange={(event) =>
                      setProtectionDurationHours(Number(event.target.value))
                    }
                  >
                    <option value={24}>24</option>
                    <option value={48}>48</option>
                    <option value={72}>72</option>
                  </select>
                </label>

                <label className="field">
                  <span>Loss floor (%)</span>
                  <select
                    value={protectionDownsidePercent}
                    onChange={(event) =>
                      setProtectionDownsidePercent(Number(event.target.value))
                    }
                  >
                    <option value={20}>20</option>
                    <option value={30}>30</option>
                    <option value={40}>40</option>
                  </select>
                </label>
              </div>

              <div className="trade-quote-grid">
                <div className="quote-line">
                  <span>Premium</span>
                  <strong>{formatSol(quote.protectionQuote.premium, 3)}</strong>
                </div>
                <div className="quote-line">
                  <span>Max payout</span>
                  <strong>{formatSol(quote.protectionQuote.maxPayout, 3)}</strong>
                </div>
                <div className="quote-line">
                  <span>Trigger price</span>
                  <strong>{formatCurrency(quote.protectionQuote.triggerPrice)}</strong>
                </div>
                <div className="quote-line">
                  <span>Protected size</span>
                  <strong>{quote.protectionQuote.amount.toFixed(4)} SOL</strong>
                </div>
              </div>
            </div>
          )}

          <div className="route-plan-list">
            {quote.routePlan.map((route, index) => (
              <div key={`${route.label}-${index}`} className="route-pill">
                <div>
                  <span>{route.label}</span>
                  <strong>{route.percent.toFixed(0)}%</strong>
                </div>
                <small>
                  {route.inputAmount.toFixed(3)} in {"->"} {route.outputAmount.toFixed(3)} out
                </small>
              </div>
            ))}
          </div>

          {quote.warning && <p className="warning-copy">{quote.warning}</p>}

          <div className="action-row">
            <button
              type="button"
              className="primary-button"
              onClick={handleExecute}
              disabled={isExecuting || isQuoting || !quote.executable}
            >
              <Zap size={18} />
              <span>
                {isExecuting
                  ? "Executing..."
                  : isQuoting
                    ? "Refreshing Quote..."
                    : "Execute Trade"}
              </span>
            </button>
            <div className="trade-status-note">
              <ShieldCheck size={16} />
              <span>
                {protectionEnabled && outputToken === "SOL"
                  ? "A confirmed trade can immediately buy cover on the resulting SOL position."
                  : "Execution is routed first, then optional protection is added when applicable."}
              </span>
            </div>
          </div>
        </article>
      </section>

      <TradeTable trades={recentTrades} />
    </div>
  );
}
