import { Buffer } from "buffer";
import bs58 from "bs58";
import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  type PartiallyDecodedInstruction,
  type ParsedInstruction,
  type ParsedTransactionWithMeta,
} from "@solana/web3.js";

import { EMPTY_VAULT } from "@/lib/empty-state";
import type {
  HistoryItem,
  LiquidityPositionSnapshot,
  Policy,
  PricingQuote,
  ShieldStats,
  VaultSnapshot,
} from "@/lib/types";
import {
  SHIELDFI_ACCOUNT_DISCRIMINATORS,
  SHIELDFI_INSTRUCTION_DISCRIMINATORS,
  SHIELDFI_PROGRAM_ID,
} from "@/lib/shieldfi-idl";

const PLACEHOLDER_ADDRESS = "11111111111111111111111111111111";
const DEFAULT_TREASURY_AUTHORITY = new PublicKey(
  "9ZwnzwWkQZXCVywhZS6otX1j6PN49jhpwGs62Gw11PjX",
);
const TREASURY_SEED = Buffer.from("treasury");
const POLICY_SEED = Buffer.from("policy");
const LP_POSITION_SEED = Buffer.from("lp_position");
const WRAPPED_SOL_MINT = new PublicKey(
  "So11111111111111111111111111111111111111112",
);

type DecodedTreasuryVault = {
  authority: PublicKey;
  bump: number;
  payoutReserveBps: number;
  totalLiquidity: number;
  availableLiquidity: number;
  premiumRevenue: number;
  totalClaimsPaid: number;
  lpTotalDeposits: number;
  paused: boolean;
};

type DecodedShieldPolicy = {
  holder: PublicKey;
  tokenMint: PublicKey;
  policyNonce: bigint;
  protectedAmount: number;
  entryPriceE6: number;
  triggerPriceE6: number;
  durationSeconds: number;
  expiryTs: number;
  premiumPaid: number;
  payoutAmount: number;
  downsideBps: number;
  bump: number;
  active: boolean;
  claimed: boolean;
};

type DecodedLiquidityPosition = {
  owner: PublicKey;
  treasury: PublicKey;
  depositedAmount: number;
  shares: number;
  bump: number;
};

type NumericInstructionKind =
  | "depositLiquidity"
  | "withdrawLiquidity"
  | "settlePolicy";

function readPublicKey(data: Buffer, offset: number) {
  return new PublicKey(data.subarray(offset, offset + 32));
}

function readU16(data: Buffer, offset: number) {
  return data.readUInt16LE(offset);
}

function readU64(data: Buffer, offset: number) {
  return Number(data.readBigUInt64LE(offset));
}

function readBigU64(data: Buffer, offset: number) {
  return data.readBigUInt64LE(offset);
}

function readI64(data: Buffer, offset: number) {
  return Number(data.readBigInt64LE(offset));
}

function encodeU16(value: number) {
  const data = Buffer.alloc(2);
  data.writeUInt16LE(value, 0);
  return data;
}

function encodeU64(value: bigint | number) {
  const data = Buffer.alloc(8);
  data.writeBigUInt64LE(BigInt(value), 0);
  return data;
}

function hasDiscriminator(data: Buffer, discriminator: Buffer) {
  return data.subarray(0, discriminator.length).equals(discriminator);
}

function toSol(value: number) {
  return value / LAMPORTS_PER_SOL;
}

function toLamports(value: number) {
  return Math.round(value * LAMPORTS_PER_SOL);
}

function toPriceE6(value: number) {
  return Math.round(value * 1_000_000);
}

function normalizeTokenLabel(tokenMint: PublicKey) {
  return tokenMint.equals(WRAPPED_SOL_MINT) ? "SOL" : tokenMint.toBase58();
}

function getConfiguredPublicKey(
  rawValue: string | undefined,
): PublicKey | null {
  if (!rawValue || rawValue === PLACEHOLDER_ADDRESS) {
    return null;
  }

  try {
    return new PublicKey(rawValue);
  } catch {
    return null;
  }
}

export function deriveTreasuryAddress(authority: PublicKey) {
  return PublicKey.findProgramAddressSync(
    [TREASURY_SEED, authority.toBuffer()],
    SHIELDFI_PROGRAM_ID,
  );
}

export function derivePolicyAddress(user: PublicKey, nonce: bigint) {
  return PublicKey.findProgramAddressSync(
    [POLICY_SEED, user.toBuffer(), encodeU64(nonce)],
    SHIELDFI_PROGRAM_ID,
  );
}

export function deriveLiquidityPositionAddress(
  owner: PublicKey,
  treasury: PublicKey,
) {
  return PublicKey.findProgramAddressSync(
    [LP_POSITION_SEED, owner.toBuffer(), treasury.toBuffer()],
    SHIELDFI_PROGRAM_ID,
  );
}

export function getTreasuryAddress() {
  const configuredAuthority = getConfiguredPublicKey(
    process.env.NEXT_PUBLIC_TREASURY_AUTHORITY,
  );
  return deriveTreasuryAddress(configuredAuthority ?? DEFAULT_TREASURY_AUTHORITY)[0];
}

export function getConfiguredTreasuryWallet() {
  return getConfiguredPublicKey(process.env.NEXT_PUBLIC_TREASURY_WALLET);
}

function decodeTreasuryVault(data: Buffer): DecodedTreasuryVault {
  let offset = 8;

  const authority = readPublicKey(data, offset);
  offset += 32;

  const bump = data.readUInt8(offset);
  offset += 1;

  const payoutReserveBps = readU16(data, offset);
  offset += 2;

  const totalLiquidity = readU64(data, offset);
  offset += 8;

  const availableLiquidity = readU64(data, offset);
  offset += 8;

  const premiumRevenue = readU64(data, offset);
  offset += 8;

  const totalClaimsPaid = readU64(data, offset);
  offset += 8;

  const lpTotalDeposits = readU64(data, offset);
  offset += 8;

  const paused = data.readUInt8(offset) === 1;

  return {
    authority,
    bump,
    payoutReserveBps,
    totalLiquidity,
    availableLiquidity,
    premiumRevenue,
    totalClaimsPaid,
    lpTotalDeposits,
    paused,
  };
}

function decodeShieldPolicy(data: Buffer): DecodedShieldPolicy {
  let offset = 8;

  const holder = readPublicKey(data, offset);
  offset += 32;

  const tokenMint = readPublicKey(data, offset);
  offset += 32;

  const policyNonce = readBigU64(data, offset);
  offset += 8;

  const protectedAmount = readU64(data, offset);
  offset += 8;

  const entryPriceE6 = readU64(data, offset);
  offset += 8;

  const triggerPriceE6 = readU64(data, offset);
  offset += 8;

  const durationSeconds = readU64(data, offset);
  offset += 8;

  const expiryTs = readI64(data, offset);
  offset += 8;

  const premiumPaid = readU64(data, offset);
  offset += 8;

  const payoutAmount = readU64(data, offset);
  offset += 8;

  const downsideBps = readU16(data, offset);
  offset += 2;

  const bump = data.readUInt8(offset);
  offset += 1;

  const active = data.readUInt8(offset) === 1;
  offset += 1;

  const claimed = data.readUInt8(offset) === 1;

  return {
    holder,
    tokenMint,
    policyNonce,
    protectedAmount,
    entryPriceE6,
    triggerPriceE6,
    durationSeconds,
    expiryTs,
    premiumPaid,
    payoutAmount,
    downsideBps,
    bump,
    active,
    claimed,
  };
}

function decodeLiquidityPosition(data: Buffer): DecodedLiquidityPosition {
  let offset = 8;

  const owner = readPublicKey(data, offset);
  offset += 32;

  const treasury = readPublicKey(data, offset);
  offset += 32;

  const depositedAmount = readU64(data, offset);
  offset += 8;

  const shares = readU64(data, offset);
  offset += 8;

  const bump = data.readUInt8(offset);

  return {
    owner,
    treasury,
    depositedAmount,
    shares,
    bump,
  };
}

function mapPolicyStatus(policy: DecodedShieldPolicy, liveMarketPrice: number) {
  if (!policy.active) {
    return policy.claimed ? "claimed" : "settled";
  }

  const now = Math.floor(Date.now() / 1000);
  if (now < policy.expiryTs) {
    return "active";
  }

  return liveMarketPrice <= policy.triggerPriceE6 / 1_000_000
    ? "triggered"
    : "expired";
}

function createChartPoint(
  label: string,
  tvl: number,
  yieldGenerated: number,
) {
  return {
    label,
    tvl,
    yield: yieldGenerated,
  };
}

function getRecentChart(snapshot: VaultSnapshot) {
  if (snapshot.totalTreasuryBalance <= 0 && snapshot.yieldGenerated <= 0) {
    return [];
  }

  return [createChartPoint("Now", snapshot.totalTreasuryBalance, snapshot.yieldGenerated)];
}

async function loadTreasuryVault(connection: Connection) {
  const treasury = getTreasuryAddress();
  if (!treasury) {
    return null;
  }

  const info = await connection.getAccountInfo(treasury, "confirmed");
  if (!info) {
    return null;
  }

  if (!hasDiscriminator(info.data, SHIELDFI_ACCOUNT_DISCRIMINATORS.treasuryVault)) {
    throw new Error("Configured treasury account does not match the ShieldFi treasury PDA.");
  }

  return {
    address: treasury,
    lamports: info.lamports,
    state: decodeTreasuryVault(info.data),
  };
}

export async function isTreasuryVaultReady(connection: Connection) {
  try {
    const treasury = getTreasuryAddress();
    if (!treasury) {
      return false;
    }

    const info = await connection.getAccountInfo(treasury, "confirmed");
    if (!info) {
      return false;
    }

    return hasDiscriminator(
      info.data,
      SHIELDFI_ACCOUNT_DISCRIMINATORS.treasuryVault,
    );
  } catch {
    return false;
  }
}

function getProgramAccounts(connection: Connection) {
  return connection.getProgramAccounts(SHIELDFI_PROGRAM_ID, {
    commitment: "confirmed",
  });
}

export async function fetchVaultSnapshot(connection: Connection): Promise<VaultSnapshot> {
  const treasury = await loadTreasuryVault(connection);
  if (!treasury) {
    return EMPTY_VAULT;
  }

  const totalTreasuryBalance = toSol(treasury.lamports);
  const availablePayoutLiquidity = toSol(treasury.state.availableLiquidity);
  const premiumRevenue = toSol(treasury.state.premiumRevenue);
  const totalClaimsPaid = toSol(treasury.state.totalClaimsPaid);
  const lpTotalDeposits = toSol(treasury.state.lpTotalDeposits);
  const utilizationBase = treasury.state.totalLiquidity;
  const utilized = Math.max(
    treasury.state.totalLiquidity - treasury.state.availableLiquidity,
    0,
  );

  const snapshot: VaultSnapshot = {
    totalTreasuryBalance,
    treasuryWalletBalance: totalTreasuryBalance,
    deployedToYield: 0,
    yieldProvider: null,
    yieldVaultAddress: null,
    availablePayoutLiquidity,
    premiumRevenue,
    reserveRevenue: premiumRevenue,
    protocolRevenue: 0,
    tradingFeeRevenue: 0,
    apy: 0,
    totalClaimsPaid,
    yieldGenerated: 0,
    lpTotalDeposits,
    vaultUtilization:
      utilizationBase > 0 ? (utilized / utilizationBase) * 100 : 0,
    chart: [],
  };

  snapshot.chart = getRecentChart(snapshot);
  return snapshot;
}

export async function fetchPolicies(
  connection: Connection,
  walletAddress?: string,
  liveMarketPrice = 0,
): Promise<Policy[]> {
  const accounts = await getProgramAccounts(connection);
  const holderFilter = walletAddress ? new PublicKey(walletAddress).toBase58() : null;

  return accounts
    .filter(({ account }) =>
      hasDiscriminator(
        account.data,
        SHIELDFI_ACCOUNT_DISCRIMINATORS.shieldPolicy,
      ),
    )
    .map(({ pubkey, account }) => {
      const decoded = decodeShieldPolicy(account.data);
      const entryPrice = decoded.entryPriceE6 / 1_000_000;
      const triggerPrice = decoded.triggerPriceE6 / 1_000_000;

      return {
        id: pubkey.toBase58(),
        wallet: decoded.holder.toBase58(),
        token: normalizeTokenLabel(decoded.tokenMint),
        protectedAmount: toSol(decoded.protectedAmount),
        entryPrice,
        triggerPrice,
        durationHours: decoded.durationSeconds / 3600,
        expiryTimestamp: new Date(decoded.expiryTs * 1000).toISOString(),
        premiumPaid: toSol(decoded.premiumPaid),
        payoutAmount: toSol(decoded.payoutAmount),
        status: mapPolicyStatus(decoded, liveMarketPrice),
        liveMarketPrice,
        claimed: decoded.claimed,
        transactionSignature: undefined,
      } satisfies Policy;
    })
    .filter((policy) => (holderFilter ? policy.wallet === holderFilter : true))
    .sort(
      (left, right) =>
        new Date(right.expiryTimestamp).getTime() -
        new Date(left.expiryTimestamp).getTime(),
    );
}

export async function fetchStats(
  connection: Connection,
  liveMarketPrice: number,
): Promise<ShieldStats> {
  const [vault, policies] = await Promise.all([
    fetchVaultSnapshot(connection),
    fetchPolicies(connection, undefined, liveMarketPrice),
  ]);

  return {
    tvl: vault.totalTreasuryBalance,
    activePolicies: policies.filter((policy) => policy.status === "active").length,
    totalClaimsPaid: vault.totalClaimsPaid,
    solPrice: liveMarketPrice,
    premiumRevenue: vault.premiumRevenue,
    protocolRevenue: vault.protocolRevenue,
    yieldGenerated: vault.yieldGenerated,
    availablePayoutLiquidity: vault.availablePayoutLiquidity,
  };
}

export async function fetchLiquidityPosition(
  connection: Connection,
  walletAddress?: string,
): Promise<LiquidityPositionSnapshot | null> {
  if (!walletAddress) {
    return null;
  }

  const treasury = getTreasuryAddress();
  if (!treasury) {
    return null;
  }

  const owner = new PublicKey(walletAddress);
  const [positionAddress] = deriveLiquidityPositionAddress(owner, treasury);
  const info = await connection.getAccountInfo(positionAddress, "confirmed");
  if (!info) {
    return null;
  }

  if (
    !hasDiscriminator(
      info.data,
      SHIELDFI_ACCOUNT_DISCRIMINATORS.liquidityPosition,
    )
  ) {
    return null;
  }

  const position = decodeLiquidityPosition(info.data);
  return {
    address: positionAddress.toBase58(),
    depositedAmount: toSol(position.depositedAmount),
    shares: toSol(position.shares),
  };
}

function getWalletBalanceDelta(
  transaction: ParsedTransactionWithMeta | null,
  walletAddress: string,
) {
  if (!transaction?.meta) {
    return 0;
  }

  const keys = transaction.transaction.message.accountKeys as Array<
    PublicKey | { pubkey: PublicKey | string }
  >;
  const walletIndex = keys.findIndex((key) => {
    if ("pubkey" in key) {
      return (
        (typeof key.pubkey === "string"
          ? key.pubkey
          : key.pubkey.toBase58()) === walletAddress
      );
    }

    return key.toBase58() === walletAddress;
  });

  if (walletIndex < 0) {
    return 0;
  }

  return (
    (transaction.meta.postBalances[walletIndex] ?? 0) -
    (transaction.meta.preBalances[walletIndex] ?? 0)
  );
}

function parseShieldfiInstruction(
  instruction: ParsedInstruction | PartiallyDecodedInstruction,
) {
  if (!("data" in instruction)) {
    return null;
  }

  const data = Buffer.from(bs58.decode(instruction.data));
  const discriminator = data.subarray(0, 8);

  if (discriminator.equals(SHIELDFI_INSTRUCTION_DISCRIMINATORS.buyProtection)) {
    return {
      type: "purchase" as const,
      amount: toSol(readU64(data, 48)),
      description: "Bought downside protection on-chain",
    };
  }

  if (discriminator.equals(SHIELDFI_INSTRUCTION_DISCRIMINATORS.depositLiquidity)) {
    return {
      type: "lp_deposit" as const,
      amount: toSol(readU64(data, 8)),
      description: "Deposited liquidity into the ShieldFi treasury",
    };
  }

  if (discriminator.equals(SHIELDFI_INSTRUCTION_DISCRIMINATORS.withdrawLiquidity)) {
    return {
      type: "lp_withdrawal" as const,
      amount: toSol(readU64(data, 8)),
      description: "Withdrew liquidity from the ShieldFi treasury",
    };
  }

  if (discriminator.equals(SHIELDFI_INSTRUCTION_DISCRIMINATORS.settlePolicy)) {
    return {
      type: "payout" as const,
      amount: 0,
      description: "Settled a ShieldFi policy on-chain",
    };
  }

  return {
    type: "wallet_tx" as const,
    amount: 0,
    description: "Submitted a ShieldFi program transaction on-chain",
  };
}

export async function fetchHistory(
  connection: Connection,
  walletAddress?: string,
): Promise<HistoryItem[]> {
  if (!walletAddress) {
    return [];
  }

  const address = new PublicKey(walletAddress);
  const signatures = await connection.getSignaturesForAddress(
    address,
    { limit: 20 },
    "confirmed",
  );

  if (signatures.length === 0) {
    return [];
  }

  const transactions = await connection.getParsedTransactions(
    signatures.map((entry) => entry.signature),
    {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    },
  );

  return signatures
    .map<HistoryItem | null>((entry, index) => {
      const transaction = transactions[index];
      const instruction = transaction?.transaction.message.instructions.find(
        (candidate) =>
          "programId" in candidate &&
          candidate.programId.toBase58() === SHIELDFI_PROGRAM_ID.toBase58(),
      );

      if (!instruction) {
        return null;
      }

      const parsed = parseShieldfiInstruction(instruction);
      if (!parsed) {
        return null;
      }

      const amount =
        parsed.type === "payout"
          ? Math.max(0, toSol(getWalletBalanceDelta(transaction, walletAddress)))
          : parsed.amount;

      const status: HistoryItem["status"] = entry.err
        ? "failed"
        : entry.confirmationStatus === "processed"
          ? "pending"
          : "confirmed";

      return {
        id: entry.signature,
        type: parsed.type,
        token: "SOL",
        amount,
        status,
        signature: entry.signature,
        timestamp: new Date(
          (entry.blockTime ?? Math.floor(Date.now() / 1000)) * 1000,
        ).toISOString(),
        description: parsed.description,
      } satisfies HistoryItem;
    })
    .filter((item): item is HistoryItem => item !== null);
}

async function buildTransactionWithInstruction(
  connection: Connection,
  feePayer: PublicKey,
  instruction: TransactionInstruction,
) {
  const latestBlockhash = await connection.getLatestBlockhash("confirmed");
  const transaction = new Transaction({
    feePayer,
    blockhash: latestBlockhash.blockhash,
    lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
  });

  transaction.add(instruction);
  return transaction;
}

function requireTreasuryAddress() {
  const treasury = getTreasuryAddress();
  if (!treasury) {
    throw new Error(
      "Configure NEXT_PUBLIC_TREASURY_AUTHORITY before using ShieldFi on-chain flows.",
    );
  }

  return treasury;
}

function requireTreasuryWalletAddress() {
  const treasuryWallet = getConfiguredTreasuryWallet();
  if (!treasuryWallet) {
    throw new Error(
      "Configure NEXT_PUBLIC_TREASURY_WALLET before routing direct treasury transfers.",
    );
  }

  return treasuryWallet;
}

export function getSimulationErrorMessage(logs?: string[] | null) {
  if (!logs || logs.length === 0) {
    return "Simulation failed. Check wallet balance and ShieldFi setup, then try again.";
  }

  const anchorMessage = [...logs]
    .reverse()
    .find((entry) => entry.includes("Error Message: "));
  if (anchorMessage) {
    return (
      anchorMessage.split("Error Message: ")[1]?.trim() ??
      "Simulation failed. Check wallet balance and ShieldFi setup, then try again."
    );
  }

  const programLog = [...logs]
    .reverse()
    .find((entry) => entry.startsWith("Program log: "));
  if (programLog) {
    return programLog.replace("Program log: ", "").trim();
  }

  return "Simulation failed. Check wallet balance and ShieldFi setup, then try again.";
}

function encodeNumericInstruction(
  kind: NumericInstructionKind,
  value: number,
) {
  return Buffer.concat([
    SHIELDFI_INSTRUCTION_DISCRIMINATORS[kind],
    encodeU64(toLamports(value)),
  ]);
}

export async function buildDepositLiquidityTransaction(
  connection: Connection,
  owner: PublicKey,
  amount: number,
) {
  const treasury = requireTreasuryAddress();
  const [position] = deriveLiquidityPositionAddress(owner, treasury);

  return buildTransactionWithInstruction(
    connection,
    owner,
    new TransactionInstruction({
      programId: SHIELDFI_PROGRAM_ID,
      keys: [
        { pubkey: owner, isSigner: true, isWritable: true },
        { pubkey: treasury, isSigner: false, isWritable: true },
        { pubkey: position, isSigner: false, isWritable: true },
        {
          pubkey: SystemProgram.programId,
          isSigner: false,
          isWritable: false,
        },
      ],
      data: encodeNumericInstruction("depositLiquidity", amount),
    }),
  );
}

export async function buildWithdrawLiquidityTransaction(
  connection: Connection,
  owner: PublicKey,
  amount: number,
) {
  const treasury = requireTreasuryAddress();
  const [position] = deriveLiquidityPositionAddress(owner, treasury);

  return buildTransactionWithInstruction(
    connection,
    owner,
    new TransactionInstruction({
      programId: SHIELDFI_PROGRAM_ID,
      keys: [
        { pubkey: owner, isSigner: true, isWritable: true },
        { pubkey: treasury, isSigner: false, isWritable: true },
        { pubkey: position, isSigner: false, isWritable: true },
      ],
      data: encodeNumericInstruction("withdrawLiquidity", amount),
    }),
  );
}

export async function buildTreasuryTransferTransaction(
  connection: Connection,
  owner: PublicKey,
  amount: number,
) {
  const treasuryWallet = requireTreasuryWalletAddress();

  return buildTransactionWithInstruction(
    connection,
    owner,
    SystemProgram.transfer({
      fromPubkey: owner,
      toPubkey: treasuryWallet,
      lamports: toLamports(amount),
    }),
  );
}

export async function buildPremiumPaymentTransaction(
  connection: Connection,
  owner: PublicKey,
  amount: number,
) {
  return buildTreasuryTransferTransaction(connection, owner, amount);
}

export async function buildProtectionTransaction(
  connection: Connection,
  owner: PublicKey,
  quote: PricingQuote,
) {
  const { transaction } = await prepareProtectionPurchase(
    connection,
    owner,
    quote,
  );
  return transaction;
}

export async function prepareProtectionPurchase(
  connection: Connection,
  owner: PublicKey,
  quote: PricingQuote,
  policyNonce = BigInt(Date.now()),
) {
  const treasury = requireTreasuryAddress();
  const [policy] = derivePolicyAddress(owner, policyNonce);

  const data = Buffer.concat([
    SHIELDFI_INSTRUCTION_DISCRIMINATORS.buyProtection,
    encodeU64(policyNonce),
    encodeU64(toLamports(quote.amount)),
    encodeU64(toPriceE6(quote.currentPrice)),
    encodeU64(toPriceE6(quote.triggerPrice)),
    encodeU64(BigInt(quote.durationHours * 3600)),
    encodeU64(toLamports(quote.premium)),
    encodeU64(toLamports(quote.maxPayout)),
    encodeU16(Math.round(quote.downsidePercent * 100)),
  ]);

  const transaction = await buildTransactionWithInstruction(
    connection,
    owner,
    new TransactionInstruction({
      programId: SHIELDFI_PROGRAM_ID,
      keys: [
        { pubkey: owner, isSigner: true, isWritable: true },
        { pubkey: WRAPPED_SOL_MINT, isSigner: false, isWritable: false },
        { pubkey: treasury, isSigner: false, isWritable: true },
        { pubkey: policy, isSigner: false, isWritable: true },
        {
          pubkey: SystemProgram.programId,
          isSigner: false,
          isWritable: false,
        },
      ],
      data,
    }),
  );

  return {
    transaction,
    policyAddress: policy,
    policyNonce,
  };
}
