# ShieldFi

ShieldFi is a Solana downside protection dApp with three production-oriented surfaces:

- `frontend/`: Next.js app with landing, protect, dashboard, vault, and history experiences
- `backend/`: Node + Express API for pricing, policy lifecycle, QuickNode-powered reads, and monitoring hooks
- `program/`: Anchor program source for policy issuance, treasury vault management, LP flows, and claim settlement

## Product Scope

ShieldFi lets traders buy downside protection for token positions over a selected duration. A typical policy can protect `10 SOL` for `72 hours` against a `30%` drawdown. If the settlement price is below the trigger level at expiry, the treasury vault pays out the insured amount according to the policy.

The project is structured for hackathon judging and post-hackathon extension:

- QuickNode is the primary Solana RPC and monitoring layer
- Solflare is the wallet-first onboarding and signing surface
- Kamino is the treasury yield dashboard and capital efficiency layer

## Repository Layout

```text
.
|-- backend/
|-- frontend/
`-- program/
```

## Quick Start

1. Install workspace dependencies from the repo root:

   ```bash
   npm install
   ```

2. Copy environment templates:

   ```bash
   copy frontend\\.env.example frontend\\.env.local
   copy backend\\.env.example backend\\.env
   copy program\\.env.example program\\.env
   ```

3. Start the API:

   ```bash
   npm run dev:backend
   ```

4. Start the frontend:

   ```bash
   npm run dev:frontend
   ```

5. If you have the Solana toolchain installed, build or test the program from `program/`:

   ```bash
   cd program
   anchor build
   anchor test
   ```

   Or from the repo root:

   ```bash
   npm run build:program
   npm run test:program
   ```

## Partner Integrations

### QuickNode

The backend is prepared to use QuickNode for:

- RPC reads and writes
- websocket subscriptions for policy and treasury monitoring
- transaction history
- policy settlement cron or webhook triggers
- treasury balance refreshes

Configure `QUICKNODE_RPC_URL` and `QUICKNODE_WSS_URL` in `backend/.env`.

### Solflare

The frontend includes:

- Solflare wallet adapter support
- wallet-first connect flows
- Solflare mobile browse deeplink helper
- transaction simulation before buy protection
- wallet transaction history views

### Kamino

The backend exposes vault metrics shaped for Kamino-backed yield dashboards, and includes a service boundary for pulling live vault analytics via the Kamino SDK. The frontend vault page renders:

- treasury TVL
- premium revenue
- payout liquidity
- APY
- yield generated
- LP routing metrics

## Important Assumptions

- The current workspace did not have Rust, Solana CLI, or Anchor installed, so the program source is included but was not compiled in this session.
- The UI and API are production-oriented scaffolds. Once environment variables and package installs are complete, the app is ready for local development and deployment hardening.
- The purchase flow is wired for real wallet simulation and submission patterns, while the final on-chain claim flow depends on deploying the included Anchor program and wiring its program ID into the frontend and backend environment.

## Next Production Steps

- install dependencies with `npm install`
- provision QuickNode mainnet or devnet endpoints
- deploy the Anchor program and update program IDs
- replace the in-memory repository with Postgres or Redis-backed persistence
- configure QuickNode webhooks or a dedicated worker to settle expired policies continuously
