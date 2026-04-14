import {
  Connection,
  Transaction
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";

import type { PricingQuote } from "@/lib/types";
import { buildProtectionTransaction as buildShieldFiProtectionTransaction } from "@/lib/shieldfi-client";

export async function buildProtectionTransaction({
  wallet,
  quote,
  connection
}: {
  wallet: WalletContextState;
  quote: PricingQuote;
  connection: Connection;
}) {
  if (!wallet.publicKey) {
    throw new Error("Connect a wallet before purchasing protection.");
  }

  return buildShieldFiProtectionTransaction(
    connection,
    wallet.publicKey,
    quote
  );
}
