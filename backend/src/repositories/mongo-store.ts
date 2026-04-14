import { MongoClient, type Db, type Filter } from "mongodb";

import type { Env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import type {
  CreateTradeInput,
  HistoryItem,
  PolicyRecord,
  TradeRecord,
  VaultActionInput,
  VaultSnapshot,
} from "../types/shieldfi.js";
import { createDefaultVaultSnapshot, type Store } from "./store.js";

const VAULT_KEY = "primary";

type VaultDocument = VaultSnapshot & {
  key: string;
  _id?: unknown;
};

type MongoDocument<T> = T & {
  _id?: unknown;
};

function stripMongoId<T extends Record<string, unknown>>(
  document: MongoDocument<T>,
): T {
  const { _id: _ignored, ...rest } = document;
  return rest as T;
}

function stripVaultKey(document: VaultDocument): VaultSnapshot {
  const { _id: _ignored, key: _key, ...snapshot } = document;
  return {
    ...snapshot,
    chart: [...snapshot.chart],
  };
}

export class MongoStore implements Store {
  private readonly db: Db;

  private readonly policies;

  private readonly history;

  private readonly trades;

  private readonly vault;

  private constructor(
    private readonly client: MongoClient,
    dbName: string,
  ) {
    this.db = client.db(dbName);
    this.policies = this.db.collection<PolicyRecord>("policies");
    this.history = this.db.collection<HistoryItem>("history");
    this.trades = this.db.collection<TradeRecord>("trades");
    this.vault = this.db.collection<VaultDocument>("vault");
  }

  static async connect(env: Env) {
    if (
      !env.MONGODB_URI ||
      env.MONGODB_URI.includes("<db_password>") ||
      env.MONGODB_URI.includes("YOUR_REAL_PASSWORD")
    ) {
      throw new Error(
        "Set MONGODB_URI with the real MongoDB Atlas password before starting the backend.",
      );
    }

    const client = new MongoClient(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });

    try {
      await client.connect();
    } catch (error) {
      await client.close().catch(() => undefined);
      throw new Error(
        "Failed to connect to MongoDB Atlas. Verify the URI, Atlas IP access list, cluster status, and whether a VPN, proxy, antivirus, or firewall is interfering with TLS.",
        { cause: error instanceof Error ? error : undefined },
      );
    }

    const store = new MongoStore(client, env.MONGODB_DB_NAME);
    await store.initialize();

    logger.info({ dbName: env.MONGODB_DB_NAME }, "Connected to MongoDB");

    return store;
  }

  async close() {
    await this.client.close();
  }

  private async initialize() {
    await Promise.all([
      this.policies.createIndex({ id: 1 }, { unique: true }),
      this.policies.createIndex({ wallet: 1, createdAt: -1 }),
      this.policies.createIndex({ expiryTimestamp: 1, claimed: 1 }),
      this.history.createIndex({ id: 1 }, { unique: true }),
      this.history.createIndex({ wallet: 1, timestamp: -1 }),
      this.trades.createIndex({ id: 1 }, { unique: true }),
      this.trades.createIndex({ wallet: 1, createdAt: -1 }),
      this.trades.createIndex({ policyId: 1 }),
      this.vault.createIndex({ key: 1 }, { unique: true }),
    ]);

    await this.vault.updateOne(
      { key: VAULT_KEY },
      {
        $setOnInsert: {
          key: VAULT_KEY,
          ...createDefaultVaultSnapshot(),
        },
      },
      { upsert: true },
    );
  }

  async listPolicies(wallet?: string) {
    const query: Filter<PolicyRecord> = wallet ? { wallet } : {};
    const documents = await this.policies
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    return documents.map((document) => stripMongoId(document));
  }

  async findPolicy(id: string) {
    const document = await this.policies.findOne({ id });
    return document ? stripMongoId(document) : null;
  }

  async createPolicy(policy: PolicyRecord) {
    await this.policies.insertOne(policy);
    return policy;
  }

  async updatePolicy(id: string, updates: Partial<PolicyRecord>) {
    const updated = await this.policies.findOneAndUpdate(
      { id },
      { $set: updates },
      { returnDocument: "after" },
    );

    return updated ? stripMongoId(updated) : null;
  }

  async listTrades(wallet?: string) {
    const query: Filter<TradeRecord> = wallet ? { wallet } : {};
    const documents = await this.trades
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    return documents.map((document) => stripMongoId(document));
  }

  async findTrade(id: string) {
    const document = await this.trades.findOne({ id });
    return document ? stripMongoId(document) : null;
  }

  async createTrade(
    trade: CreateTradeInput & { id: string; createdAt: string },
  ) {
    await this.trades.insertOne(trade);
    return trade;
  }

  async updateTrade(id: string, updates: Partial<TradeRecord>) {
    const updated = await this.trades.findOneAndUpdate(
      { id },
      { $set: updates },
      { returnDocument: "after" },
    );

    return updated ? stripMongoId(updated) : null;
  }

  async getExpiringPolicies(now = new Date()) {
    const documents = await this.policies
      .find({
        expiryTimestamp: { $lte: now.toISOString() },
        claimed: false,
      })
      .sort({ expiryTimestamp: 1 })
      .toArray();

    return documents.map((document) => stripMongoId(document));
  }

  async getVault() {
    const document = await this.vault.findOne({ key: VAULT_KEY });

    if (!document) {
      const snapshot = createDefaultVaultSnapshot();
      await this.setVault(snapshot);
      return snapshot;
    }

    return stripVaultKey(document);
  }

  async setVault(next: VaultSnapshot) {
    await this.vault.updateOne(
      { key: VAULT_KEY },
      {
        $set: {
          key: VAULT_KEY,
          ...next,
        },
      },
      { upsert: true },
    );
  }

  async updateVault(partial: Partial<VaultSnapshot>) {
    const current = await this.getVault();
    const next = {
      ...current,
      ...partial,
    };

    await this.setVault(next);
    return next;
  }

  async recordHistory(item: HistoryItem) {
    await this.history.insertOne(item);
    return item;
  }

  async getHistory(wallet?: string) {
    const query: Filter<HistoryItem> = wallet
      ? {
          $or: [{ wallet }, { wallet: { $exists: false } }],
        }
      : {};

    const documents = await this.history
      .find(query)
      .sort({ timestamp: -1 })
      .toArray();

    return documents.map((document) => stripMongoId(document));
  }

  async applyVaultAction(action: VaultActionInput) {
    const current = await this.getVault();
    const next =
      action.action === "deposit"
        ? {
            ...current,
            totalTreasuryBalance: current.totalTreasuryBalance + action.amount,
            treasuryWalletBalance:
              current.treasuryWalletBalance + action.amount,
            availablePayoutLiquidity:
              current.availablePayoutLiquidity + action.amount,
            lpTotalDeposits: current.lpTotalDeposits + action.amount,
          }
        : {
            ...current,
            totalTreasuryBalance: Math.max(
              0,
              current.totalTreasuryBalance - action.amount,
            ),
            treasuryWalletBalance: Math.max(
              0,
              current.treasuryWalletBalance - action.amount,
            ),
            availablePayoutLiquidity: Math.max(
              0,
              current.availablePayoutLiquidity - action.amount,
            ),
            lpTotalDeposits: Math.max(
              0,
              current.lpTotalDeposits - action.amount,
            ),
          };

    await this.setVault(next);
    return next;
  }
}
