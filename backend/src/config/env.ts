import { existsSync } from "node:fs";
import { resolve } from "node:path";

import dotenv from "dotenv";
import { z } from "zod";

for (const candidate of [
  resolve(process.cwd(), ".env"),
  resolve(process.cwd(), "backend/.env"),
]) {
  if (existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
  }
}

const envSchema = z.object({
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  SOLANA_NETWORK: z.string().default("devnet"),
  QUICKNODE_RPC_URL: z.string().default("https://api.devnet.solana.com"),
  QUICKNODE_WSS_URL: z.string().optional(),
  MONGODB_URI: z
    .string()
    .default(
      "mongodb+srv://godwinfriday31_db_user:<db_password>@cluster0.jgapbr2.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0",
    ),
  MONGODB_DB_NAME: z.string().default("shieldfi"),
  SHIELDFI_PROGRAM_ID: z
    .string()
    .default("Cf66Hc7JDGXjsnUyG4T2P1WL2RAGaMTXDPSRn2xUfFPK"),
  TREASURY_WALLET: z
    .string()
    .default("D9h2DtVzQjJ65SWPBnUn8JpTiubgpaGZ9b1HV5KnyQLN"),
  JUPITER_API_BASE_URL: z
    .string()
    .default("https://lite-api.jup.ag"),
  JUPITER_API_KEY: z.string().optional(),
  DEFAULT_SLIPPAGE_BPS: z.coerce.number().default(50),
  PROTOCOL_PREMIUM_SHARE_BPS: z.coerce.number().default(1500),
  PROTOCOL_TRADING_FEE_SHARE_BPS: z.coerce.number().default(3000),
  PYTH_HERMES_URL: z.string().default("https://hermes.pyth.network"),
  PYTH_SOL_PRICE_FEED_ID: z
    .string()
    .default(
      "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
    ),
  KAMINO_API_BASE_URL: z.string().optional(),
  KAMINO_VAULT_ADDRESS: z.string().optional(),
  ENABLE_POLICY_MONITOR: z.string().default("true"),
  POLICY_MONITOR_INTERVAL_MS: z.coerce.number().default(30000),
});

const parsed = envSchema.parse(process.env);

export const env = {
  ...parsed,
  ENABLE_POLICY_MONITOR: parsed.ENABLE_POLICY_MONITOR !== "false",
};

export type Env = typeof env;
