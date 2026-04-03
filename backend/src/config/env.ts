import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(8787),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SOLANA_NETWORK: z.string().default("devnet"),
  QUICKNODE_RPC_URL: z.string().default("https://api.devnet.solana.com"),
  QUICKNODE_WSS_URL: z.string().optional(),
  SHIELDFI_PROGRAM_ID: z.string().default("11111111111111111111111111111111"),
  TREASURY_WALLET: z.string().default("11111111111111111111111111111111"),
  PYTH_HERMES_URL: z.string().default("https://hermes.pyth.network"),
  PYTH_SOL_PRICE_FEED_ID: z.string().optional(),
  KAMINO_API_BASE_URL: z.string().optional(),
  KAMINO_VAULT_ADDRESS: z.string().optional(),
  ENABLE_POLICY_MONITOR: z.string().default("true"),
  POLICY_MONITOR_INTERVAL_MS: z.coerce.number().default(30000)
});

const parsed = envSchema.parse(process.env);

export const env = {
  ...parsed,
  ENABLE_POLICY_MONITOR: parsed.ENABLE_POLICY_MONITOR !== "false"
};

export type Env = typeof env;
