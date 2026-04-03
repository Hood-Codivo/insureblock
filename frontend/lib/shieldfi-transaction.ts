import { Buffer } from "buffer";
import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";

import type { PricingQuote } from "@/lib/types";

const MEMO_PROGRAM_ID = new PublicKey(
  "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"
);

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

  const treasuryWallet = new PublicKey(
    process.env.NEXT_PUBLIC_TREASURY_WALLET ??
      "11111111111111111111111111111111"
  );

  const latestBlockhash = await connection.getLatestBlockhash("confirmed");
  const transaction = new Transaction({
    feePayer: wallet.publicKey,
    blockhash: latestBlockhash.blockhash,
    lastValidBlockHeight: latestBlockhash.lastValidBlockHeight
  });

  transaction.add(
    SystemProgram.transfer({
      fromPubkey: wallet.publicKey,
      toPubkey: treasuryWallet,
      lamports: Math.round(quote.premium * LAMPORTS_PER_SOL)
    })
  );

  const memoPayload = Buffer.from(
    JSON.stringify({
      kind: "shieldfi_policy_purchase",
      token: quote.token,
      amount: quote.amount,
      durationHours: quote.durationHours,
      downsidePercent: quote.downsidePercent,
      triggerPrice: quote.triggerPrice,
      premium: quote.premium
    }),
    "utf8"
  );

  transaction.add(
    new TransactionInstruction({
      keys: [],
      programId: MEMO_PROGRAM_ID,
      data: memoPayload
    })
  );

  return transaction;
}
