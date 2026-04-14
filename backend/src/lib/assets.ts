export type SupportedSymbol = "SOL" | "USDC";

export interface AssetDefinition {
  symbol: SupportedSymbol;
  name: string;
  mint: string;
  decimals: number;
  color: string;
}

export const ASSETS: AssetDefinition[] = [
  {
    symbol: "SOL",
    name: "Solana",
    mint: "So11111111111111111111111111111111111111112",
    decimals: 9,
    color: "#00d7a8",
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    decimals: 6,
    color: "#3cc6ff",
  },
];

export const ASSET_BY_SYMBOL = new Map(
  ASSETS.map((asset) => [asset.symbol, asset]),
);

export const ASSET_BY_MINT = new Map(
  ASSETS.map((asset) => [asset.mint, asset]),
);

export function getAssetBySymbol(symbol: string) {
  return ASSET_BY_SYMBOL.get(symbol.toUpperCase() as SupportedSymbol) ?? null;
}

export function getAssetByMint(mint: string) {
  return ASSET_BY_MINT.get(mint) ?? null;
}
