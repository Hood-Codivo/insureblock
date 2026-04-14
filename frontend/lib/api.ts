import type {
  AssetSnapshot,
  ExecuteTradePayload,
  ExecuteTradeResult,
  HistoryItem,
  LiquidityPositionSnapshot,
  MarketSnapshot,
  Policy,
  PortfolioSnapshot,
  PricingQuote,
  PricingQuoteRequest,
  PurchasePolicyPayload,
  ShieldStats,
  TradeQuote,
  TradeQuoteRequest,
  TradeRecord,
  VaultActionPayload,
  VaultSnapshot,
  YieldActionPayload
} from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8787";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    cache: "no-store"
  });

  if (!response.ok) {
    const message = await response.text();
    let parsedMessage: string | null = null;

    try {
      const parsed = JSON.parse(message) as { message?: string };
      parsedMessage = parsed.message ?? null;
    } catch {
      parsedMessage = null;
    }

    throw new Error(parsedMessage || message || `Request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

export const api = {
  getStats() {
    return requestJson<ShieldStats>("/api/stats");
  },
  getTradingAssets() {
    return requestJson<AssetSnapshot[]>("/api/trading/assets");
  },
  getMarket(symbol = "SOL", interval = "15m") {
    return requestJson<MarketSnapshot>(
      `/api/trading/market?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}`
    );
  },
  getTradeQuote(payload: TradeQuoteRequest) {
    return requestJson<TradeQuote>("/api/trading/quote", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  executeTrade(payload: ExecuteTradePayload) {
    return requestJson<ExecuteTradeResult>("/api/trading/execute", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  getTrades(wallet?: string) {
    const params = wallet ? `?wallet=${encodeURIComponent(wallet)}` : "";
    return requestJson<TradeRecord[]>(`/api/trades${params}`);
  },
  getPortfolio(wallet?: string) {
    if (!wallet) {
      return Promise.resolve(null as PortfolioSnapshot | null);
    }

    return requestJson<PortfolioSnapshot>(
      `/api/portfolio?wallet=${encodeURIComponent(wallet)}`
    );
  },
  getVault() {
    return requestJson<VaultSnapshot>("/api/vault");
  },
  getVaultPosition(wallet?: string) {
    if (!wallet) {
      return Promise.resolve(null as LiquidityPositionSnapshot | null);
    }

    return requestJson<LiquidityPositionSnapshot | null>(
      `/api/vault/position?wallet=${encodeURIComponent(wallet)}`
    );
  },
  getHistory(wallet?: string) {
    const params = wallet ? `?wallet=${encodeURIComponent(wallet)}` : "";
    return requestJson<HistoryItem[]>(`/api/history${params}`);
  },
  getPolicies(wallet?: string) {
    const params = wallet ? `?wallet=${encodeURIComponent(wallet)}` : "";
    return requestJson<Policy[]>(`/api/policies${params}`);
  },
  getQuote(payload: PricingQuoteRequest) {
    return requestJson<PricingQuote>("/api/pricing/quote", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  createPolicy(payload: PurchasePolicyPayload) {
    return requestJson<Policy>("/api/policies", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  depositVault(payload: VaultActionPayload) {
    return requestJson<{ ok: true; message: string; snapshot: VaultSnapshot }>(
      "/api/vault/deposit",
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );
  },
  withdrawVault(payload: VaultActionPayload) {
    return requestJson<{ ok: true; message: string; snapshot: VaultSnapshot }>(
      "/api/vault/withdraw",
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );
  },
  deployYield(payload: YieldActionPayload) {
    return requestJson<{ ok: true; message: string; snapshot: VaultSnapshot }>(
      "/api/vault/deploy-yield",
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );
  },
  recallYield(payload: YieldActionPayload) {
    return requestJson<{ ok: true; message: string; snapshot: VaultSnapshot }>(
      "/api/vault/recall-yield",
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );
  },
  async getSolPrice() {
    const quote = await api.getQuote({
      token: "SOL",
      amount: 1,
      durationHours: 24,
      downsidePercent: 10
    });

    return quote.currentPrice;
  }
};
