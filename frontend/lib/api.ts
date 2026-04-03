import {
  buildDemoQuote,
  demoHistory,
  demoPolicies,
  demoStats,
  demoVault
} from "@/lib/demo-data";
import type {
  HistoryItem,
  Policy,
  PricingQuote,
  PricingQuoteRequest,
  PurchasePolicyPayload,
  ShieldStats,
  VaultActionPayload,
  VaultSnapshot
} from "@/lib/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8787";

async function requestJson<T>(
  path: string,
  init: RequestInit | undefined,
  fallback: T
): Promise<T> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {})
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }

    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

export const api = {
  getStats() {
    return requestJson<ShieldStats>("/api/stats", undefined, demoStats);
  },
  getPolicies(wallet?: string) {
    const query = wallet ? `?wallet=${encodeURIComponent(wallet)}` : "";
    return requestJson<Policy[]>(
      `/api/policies${query}`,
      undefined,
      demoPolicies
    );
  },
  getVault() {
    return requestJson<VaultSnapshot>("/api/vault", undefined, demoVault);
  },
  getHistory(wallet?: string) {
    const query = wallet ? `?wallet=${encodeURIComponent(wallet)}` : "";
    return requestJson<HistoryItem[]>(
      `/api/history${query}`,
      undefined,
      demoHistory
    );
  },
  getQuote(payload: PricingQuoteRequest) {
    return requestJson<PricingQuote>(
      "/api/pricing/quote",
      {
        method: "POST",
        body: JSON.stringify(payload)
      },
      buildDemoQuote(payload)
    );
  },
  createPolicy(payload: PurchasePolicyPayload) {
    return requestJson<Policy>(
      "/api/policies",
      {
        method: "POST",
        body: JSON.stringify(payload)
      },
      {
        id: `POL-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        wallet: payload.wallet,
        token: payload.quote.token,
        protectedAmount: payload.quote.amount,
        entryPrice: payload.quote.currentPrice,
        triggerPrice: payload.quote.triggerPrice,
        durationHours: payload.quote.durationHours,
        expiryTimestamp: new Date(
          Date.now() + payload.quote.durationHours * 60 * 60 * 1000
        ).toISOString(),
        premiumPaid: payload.quote.premium,
        payoutAmount: payload.quote.maxPayout,
        status: "active",
        liveMarketPrice: payload.quote.currentPrice,
        claimed: false,
        transactionSignature: payload.signature
      }
    );
  },
  submitVaultAction(payload: VaultActionPayload) {
    const path =
      payload.action === "deposit" ? "/api/vault/deposit" : "/api/vault/withdraw";

    return requestJson<{ ok: boolean; message: string }>(
      path,
      {
        method: "POST",
        body: JSON.stringify(payload)
      },
      {
        ok: true,
        message: `${payload.action} request recorded`
      }
    );
  }
};

