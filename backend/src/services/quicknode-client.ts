import {
  Connection,
  LAMPORTS_PER_SOL,
  PublicKey
} from "@solana/web3.js";

import type { Env } from "../config/env.js";
import type { HistoryItem } from "../types/shieldfi.js";

export class QuickNodeClient {
  private readonly connection: Connection;

  constructor(private readonly env: Env) {
    this.connection = new Connection(env.QUICKNODE_RPC_URL, {
      commitment: "confirmed",
      wsEndpoint: env.QUICKNODE_WSS_URL
    });
  }

  getConnection() {
    return this.connection;
  }

  async getTreasuryBalance(address: string) {
    if (!address || address === "11111111111111111111111111111111") {
      return 0;
    }

    try {
      const lamports = await this.connection.getBalance(
        new PublicKey(address),
        "confirmed"
      );
      return lamports / LAMPORTS_PER_SOL;
    } catch {
      return 0;
    }
  }

  async getLatestSlot() {
    try {
      return await this.connection.getSlot("confirmed");
    } catch {
      return 0;
    }
  }

  async getWalletHistory(address: string, limit = 8): Promise<HistoryItem[]> {
    try {
      const signatures = await this.connection.getSignaturesForAddress(
        new PublicKey(address),
        { limit },
        "confirmed"
      );

      return signatures.map((signature, index) => ({
        id: `wallet-${signature.signature}`,
        type: "wallet_tx",
        token: "SOL",
        amount: 0,
        status: signature.err ? "failed" : "confirmed",
        signature: signature.signature,
        timestamp: new Date((signature.blockTime ?? Date.now() / 1000) * 1000).toISOString(),
        description:
          index === 0
            ? "Most recent wallet transaction observed via QuickNode"
            : "Wallet activity indexed through QuickNode RPC"
      }));
    } catch {
      return [];
    }
  }
}
