import type { Env } from "../config/env.js";
import type { VaultSnapshot } from "../types/shieldfi.js";

export class KaminoService {
  constructor(private readonly env: Env) {}

  async enrichVaultSnapshot(snapshot: VaultSnapshot) {
    if (
      snapshot.deployedToYield <= 0 ||
      snapshot.yieldProvider?.trim().toLowerCase() !== "kamino"
    ) {
      return snapshot;
    }

    if (!this.env.KAMINO_API_BASE_URL || !this.env.KAMINO_VAULT_ADDRESS) {
      return snapshot;
    }

    try {
      const url = new URL(
        `/vaults/${snapshot.yieldVaultAddress ?? this.env.KAMINO_VAULT_ADDRESS}`,
        this.env.KAMINO_API_BASE_URL
      );
      const response = await fetch(url);
      if (!response.ok) {
        return snapshot;
      }

      const payload = (await response.json()) as Record<string, unknown>;
      return {
        ...snapshot,
        apy: Number(payload.apy ?? snapshot.apy),
        yieldGenerated: Number(payload.yieldGenerated ?? snapshot.yieldGenerated)
      };
    } catch {
      return snapshot;
    }
  }
}
