import { ASSETS, getAssetBySymbol, type SupportedSymbol } from "../lib/assets.js";
import type { AssetSnapshot, MarketCandle, MarketSnapshot } from "../types/shieldfi.js";
import { PriceService } from "./price-service.js";

function round(value: number, digits = 4) {
  return Number(value.toFixed(digits));
}

function getIntervalMinutes(interval: string) {
  switch (interval) {
    case "5m":
      return 5;
    case "1h":
      return 60;
    case "4h":
      return 240;
    default:
      return 15;
  }
}

function getSeed(symbol: SupportedSymbol) {
  return symbol === "SOL" ? 1.7 : 0.8;
}

function buildCandles(
  symbol: SupportedSymbol,
  spotPrice: number,
  interval: string,
  limit: number,
): MarketCandle[] {
  const minutes = getIntervalMinutes(interval);
  const seed = getSeed(symbol);
  const candles: MarketCandle[] = [];
  let previousClose = spotPrice * (symbol === "SOL" ? 0.94 : 1);

  for (let index = 0; index < limit; index += 1) {
    const age = limit - index - 1;
    const timestamp = new Date(Date.now() - age * minutes * 60_000).toISOString();
    const trend = (index / Math.max(limit - 1, 1)) * (spotPrice - previousClose);
    const oscillation = Math.sin(index * 0.7 + seed) * spotPrice * 0.018;
    const open = previousClose;
    const close = Math.max(0.0001, open + trend * 0.24 + oscillation);
    const high = Math.max(open, close) + Math.abs(Math.cos(index * 0.53 + seed)) * spotPrice * 0.01;
    const low = Math.max(
      0.0001,
      Math.min(open, close) - Math.abs(Math.sin(index * 0.49 + seed)) * spotPrice * 0.01,
    );
    const volume =
      symbol === "SOL"
        ? 18_000 + Math.abs(Math.sin(index * 0.31 + seed)) * 12_000
        : 1_000_000 + Math.abs(Math.cos(index * 0.29 + seed)) * 600_000;

    candles.push({
      timestamp,
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(index === limit - 1 ? spotPrice : close),
      volume: round(volume, 2),
    });

    previousClose = close;
  }

  return candles;
}

export class MarketService {
  constructor(private readonly priceService: PriceService) {}

  async getMarketSnapshot(
    symbol: string,
    interval = "15m",
    limit = 48,
  ): Promise<MarketSnapshot> {
    const asset = getAssetBySymbol(symbol);
    if (!asset) {
      throw new Error(`Unsupported market symbol: ${symbol}`);
    }

    const spotPrice = await this.priceService.getSpotPrice(asset.symbol);
    const candles = buildCandles(asset.symbol, spotPrice, interval, limit);
    const firstClose = candles[0]?.close ?? spotPrice;
    const lastClose = candles[candles.length - 1]?.close ?? spotPrice;
    const change24h =
      firstClose > 0 ? round(((lastClose - firstClose) / firstClose) * 100, 2) : 0;

    const assetSnapshot: AssetSnapshot = {
      symbol: asset.symbol,
      name: asset.name,
      mint: asset.mint,
      decimals: asset.decimals,
      color: asset.color,
      price: round(spotPrice, asset.symbol === "USDC" ? 4 : 2),
      change24h,
    };

    return {
      asset: assetSnapshot,
      interval,
      candles,
      high24h: Math.max(...candles.map((candle) => candle.high)),
      low24h: Math.min(...candles.map((candle) => candle.low)),
      volume24h: round(
        candles.reduce((total, candle) => total + candle.volume, 0),
        2,
      ),
    };
  }

  async listAssets(): Promise<AssetSnapshot[]> {
    return Promise.all(
      ASSETS.map(async (asset) => {
        const snapshot = await this.getMarketSnapshot(asset.symbol, "15m", 48);
        return snapshot.asset;
      }),
    );
  }
}
