import { MemoryStore } from "../repositories/memory-store.js";
import { QuickNodeClient } from "./quicknode-client.js";

export class TransactionService {
  constructor(
    private readonly store: MemoryStore,
    private readonly quicknode: QuickNodeClient
  ) {}

  async getHistory(wallet?: string) {
    const local = this.store.getHistory(wallet);

    if (!wallet || wallet === "guest") {
      return local;
    }

    const chain = await this.quicknode.getWalletHistory(wallet);
    const deduped = [...local];

    for (const item of chain) {
      if (!deduped.some((existing) => existing.signature === item.signature)) {
        deduped.push(item);
      }
    }

    return deduped.sort(
      (left, right) =>
        new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime()
    );
  }
}

