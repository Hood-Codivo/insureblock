import type {
  HistoryItem,
  Policy,
  PricingQuote,
  PricingQuoteRequest,
  ShieldStats,
  VaultSnapshot
} from "@/lib/types";

export const demoStats: ShieldStats = {
  tvl: 1428.34,
  activePolicies: 126,
  totalClaimsPaid: 212.9,
  solPrice: 174.62,
  premiumRevenue: 81.35,
  yieldGenerated: 17.28,
  availablePayoutLiquidity: 1092.41
};

export const demoPolicies: Policy[] = [
  {
    id: "POL-8A2D1",
    wallet: "WalletConnected",
    token: "SOL",
    protectedAmount: 10,
    entryPrice: 174.62,
    triggerPrice: 122.23,
    durationHours: 72,
    expiryTimestamp: new Date(Date.now() + 1000 * 60 * 60 * 52).toISOString(),
    premiumPaid: 0.54,
    payoutAmount: 4.2,
    status: "active",
    liveMarketPrice: 171.12,
    claimed: false,
    transactionSignature: "4hE7q...policy"
  },
  {
    id: "POL-4Z7K2",
    wallet: "WalletConnected",
    token: "SOL",
    protectedAmount: 24,
    entryPrice: 181.11,
    triggerPrice: 153.94,
    durationHours: 168,
    expiryTimestamp: new Date(Date.now() + 1000 * 60 * 60 * 112).toISOString(),
    premiumPaid: 1.38,
    payoutAmount: 6.8,
    status: "active",
    liveMarketPrice: 171.12,
    claimed: false,
    transactionSignature: "7fK2d...policy"
  }
];

export const demoVault: VaultSnapshot = {
  totalTreasuryBalance: 1428.34,
  availablePayoutLiquidity: 1092.41,
  premiumRevenue: 81.35,
  apy: 7.82,
  totalClaimsPaid: 212.9,
  yieldGenerated: 17.28,
  lpTotalDeposits: 1146.3,
  vaultUtilization: 23.5,
  chart: [
    { label: "Mon", tvl: 1182, yield: 11.1 },
    { label: "Tue", tvl: 1218, yield: 12.8 },
    { label: "Wed", tvl: 1254, yield: 13.6 },
    { label: "Thu", tvl: 1291, yield: 14.1 },
    { label: "Fri", tvl: 1334, yield: 15.4 },
    { label: "Sat", tvl: 1378, yield: 16.3 },
    { label: "Sun", tvl: 1428, yield: 17.28 }
  ]
};

export const demoHistory: HistoryItem[] = [
  {
    id: "HIST-1",
    type: "purchase",
    token: "SOL",
    amount: 0.54,
    status: "confirmed",
    signature: "5M8r...buy",
    timestamp: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    description: "Purchased 72h protection for 10 SOL at a 30% threshold"
  },
  {
    id: "HIST-2",
    type: "lp_deposit",
    token: "SOL",
    amount: 15,
    status: "confirmed",
    signature: "93qJ...deposit",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    description: "Added liquidity to the ShieldFi treasury reserve"
  },
  {
    id: "HIST-3",
    type: "payout",
    token: "SOL",
    amount: 2.4,
    status: "confirmed",
    signature: "2aXw...claim",
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 38).toISOString(),
    description: "Policy settlement executed after trigger breach"
  }
];

export function buildDemoQuote(input: PricingQuoteRequest): PricingQuote {
  const currentPrice = demoStats.solPrice;
  const triggerPrice = currentPrice * (1 - input.downsidePercent / 100);
  const durationMultiplier = Number((1 + input.durationHours / 96).toFixed(2));
  const volatilityMultiplier = input.token === "SOL" ? 1.12 : 1.32;
  const riskFactor = Number((0.02 * volatilityMultiplier).toFixed(4));
  const premium = Number(
    (input.amount * riskFactor * durationMultiplier * (input.downsidePercent / 25)).toFixed(3)
  );
  const maxPayout = Number((input.amount * (input.downsidePercent / 100) * 1.4).toFixed(3));

  return {
    ...input,
    currentPrice,
    triggerPrice: Number(triggerPrice.toFixed(2)),
    premium,
    maxPayout,
    riskFactor,
    durationMultiplier,
    volatilityMultiplier
  };
}

