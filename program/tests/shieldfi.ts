import * as anchor from "@coral-xyz/anchor";
import anchorPkg from "@coral-xyz/anchor";
import { strict as assert } from "node:assert";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";

import type { Shieldfi } from "../target/types/shieldfi";

declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => Promise<void> | void) => void;

describe("shieldfi", () => {
  const BN = anchorPkg.BN;
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Shieldfi as anchor.Program<Shieldfi>;
  const treasurySeed = Buffer.from("treasury");
  const policySeed = Buffer.from("policy");
  const lpPositionSeed = Buffer.from("lp_position");
  const toBn = (value: number) => new BN(value);
  const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  async function airdrop(
    publicKey: PublicKey,
    amount = 5 * LAMPORTS_PER_SOL,
  ): Promise<void> {
    const signature = await provider.connection.requestAirdrop(
      publicKey,
      amount,
    );
    await provider.connection.confirmTransaction(signature, "confirmed");
  }

  async function createFundedKeypair(
    amount = 5 * LAMPORTS_PER_SOL,
  ): Promise<Keypair> {
    const keypair = Keypair.generate();
    await airdrop(keypair.publicKey, amount);
    return keypair;
  }

  function findTreasury(authority: PublicKey): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [treasurySeed, authority.toBuffer()],
      program.programId,
    );
  }

  function findPosition(
    owner: PublicKey,
    treasury: PublicKey,
  ): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [lpPositionSeed, owner.toBuffer(), treasury.toBuffer()],
      program.programId,
    );
  }

  function findPolicy(
    user: PublicKey,
    nonce: {
      toArrayLike: (
        ArrayType: typeof Buffer,
        endian: "le" | "be",
        length: number,
      ) => Buffer;
    },
  ): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [policySeed, user.toBuffer(), nonce.toArrayLike(Buffer, "le", 8)],
      program.programId,
    );
  }

  async function initializeTreasury(payoutReserveBps = 2_500) {
    const authority = Keypair.generate();
    const [treasury, bump] = findTreasury(authority.publicKey);

    await program.methods
      .initializeTreasury(payoutReserveBps)
      .accountsStrict({
        payer: provider.wallet.publicKey,
        authority: authority.publicKey,
        treasury,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority])
      .rpc();

    return { authority, treasury, bump };
  }

  it("initializes a treasury vault", async () => {
    const payoutReserveBps = 1_500;
    const { authority, treasury, bump } =
      await initializeTreasury(payoutReserveBps);
    const treasuryAccount = await program.account.treasuryVault.fetch(treasury);

    assert.ok(treasuryAccount.authority.equals(authority.publicKey));
    assert.equal(treasuryAccount.bump, bump);
    assert.equal(treasuryAccount.payoutReserveBps, payoutReserveBps);
    assert.equal(treasuryAccount.totalLiquidity.toNumber(), 0);
    assert.equal(treasuryAccount.availableLiquidity.toNumber(), 0);
    assert.equal(treasuryAccount.premiumRevenue.toNumber(), 0);
    assert.equal(treasuryAccount.totalClaimsPaid.toNumber(), 0);
    assert.equal(treasuryAccount.lpTotalDeposits.toNumber(), 0);
    assert.equal(treasuryAccount.paused, false);
  });

  it("deposits liquidity and accumulates the LP position", async () => {
    const { treasury } = await initializeTreasury();
    const owner = await createFundedKeypair();
    const [position, bump] = findPosition(owner.publicKey, treasury);
    const firstDeposit = LAMPORTS_PER_SOL;
    const secondDeposit = LAMPORTS_PER_SOL / 2;

    await program.methods
      .depositLiquidity(toBn(firstDeposit))
      .accountsStrict({
        owner: owner.publicKey,
        treasury,
        position,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc();

    await program.methods
      .depositLiquidity(toBn(secondDeposit))
      .accountsStrict({
        owner: owner.publicKey,
        treasury,
        position,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc();

    const treasuryAccount = await program.account.treasuryVault.fetch(treasury);
    const positionAccount =
      await program.account.liquidityPosition.fetch(position);

    assert.ok(positionAccount.owner.equals(owner.publicKey));
    assert.ok(positionAccount.treasury.equals(treasury));
    assert.equal(positionAccount.bump, bump);
    assert.equal(
      positionAccount.depositedAmount.toNumber(),
      firstDeposit + secondDeposit,
    );
    assert.equal(
      positionAccount.shares.toNumber(),
      firstDeposit + secondDeposit,
    );
    assert.equal(
      treasuryAccount.totalLiquidity.toNumber(),
      firstDeposit + secondDeposit,
    );
    assert.equal(
      treasuryAccount.availableLiquidity.toNumber(),
      firstDeposit + secondDeposit,
    );
    assert.equal(
      treasuryAccount.lpTotalDeposits.toNumber(),
      firstDeposit + secondDeposit,
    );
  });

  it("buys protection and persists the policy metadata", async () => {
    const { treasury } = await initializeTreasury();
    const user = await createFundedKeypair();
    const tokenMint = Keypair.generate().publicKey;
    const policyNonce = toBn(7);
    const protectedAmount = 2 * LAMPORTS_PER_SOL;
    const entryPriceE6 = 100_000_000;
    const triggerPriceE6 = 70_000_000;
    const durationSeconds = 60;
    const premiumPaid = 100_000_000;
    const payoutAmount = 500_000_000;
    const downsideBps = 3_000;
    const [policy, bump] = findPolicy(user.publicKey, policyNonce);

    await program.methods
      .buyProtection({
        policyNonce,
        protectedAmount: toBn(protectedAmount),
        entryPriceE6: toBn(entryPriceE6),
        triggerPriceE6: toBn(triggerPriceE6),
        durationSeconds: toBn(durationSeconds),
        premiumPaid: toBn(premiumPaid),
        payoutAmount: toBn(payoutAmount),
        downsideBps,
      })
      .accountsStrict({
        user: user.publicKey,
        tokenMint,
        treasury,
        policy,
        systemProgram: SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    const now = Math.floor(Date.now() / 1000);
    const treasuryAccount = await program.account.treasuryVault.fetch(treasury);
    const policyAccount = await program.account.shieldPolicy.fetch(policy);

    assert.ok(policyAccount.holder.equals(user.publicKey));
    assert.ok(policyAccount.tokenMint.equals(tokenMint));
    assert.equal(policyAccount.policyNonce.toNumber(), policyNonce.toNumber());
    assert.equal(policyAccount.protectedAmount.toNumber(), protectedAmount);
    assert.equal(policyAccount.entryPriceE6.toNumber(), entryPriceE6);
    assert.equal(policyAccount.triggerPriceE6.toNumber(), triggerPriceE6);
    assert.equal(policyAccount.durationSeconds.toNumber(), durationSeconds);
    assert.ok(policyAccount.expiryTs.toNumber() >= now + durationSeconds - 2);
    assert.equal(policyAccount.premiumPaid.toNumber(), premiumPaid);
    assert.equal(policyAccount.payoutAmount.toNumber(), payoutAmount);
    assert.equal(policyAccount.downsideBps, downsideBps);
    assert.equal(policyAccount.bump, bump);
    assert.equal(policyAccount.active, true);
    assert.equal(policyAccount.claimed, false);
    assert.equal(treasuryAccount.totalLiquidity.toNumber(), premiumPaid);
    assert.equal(treasuryAccount.availableLiquidity.toNumber(), premiumPaid);
    assert.equal(treasuryAccount.premiumRevenue.toNumber(), premiumPaid);
  });

  it("settles an expired policy and pays the holder", async () => {
    const { treasury } = await initializeTreasury();
    const liquidityProvider = await createFundedKeypair();
    const holder = await createFundedKeypair();
    const keeper = await createFundedKeypair();
    const [position] = findPosition(liquidityProvider.publicKey, treasury);
    const depositAmount = 3 * LAMPORTS_PER_SOL;
    const policyNonce = toBn(11);
    const premiumPaid = 100_000_000;
    const payoutAmount = 500_000_000;
    const [policy] = findPolicy(holder.publicKey, policyNonce);

    await program.methods
      .depositLiquidity(toBn(depositAmount))
      .accountsStrict({
        owner: liquidityProvider.publicKey,
        treasury,
        position,
        systemProgram: SystemProgram.programId,
      })
      .signers([liquidityProvider])
      .rpc();

    await program.methods
      .buyProtection({
        policyNonce,
        protectedAmount: toBn(LAMPORTS_PER_SOL),
        entryPriceE6: toBn(100_000_000),
        triggerPriceE6: toBn(80_000_000),
        durationSeconds: toBn(1),
        premiumPaid: toBn(premiumPaid),
        payoutAmount: toBn(payoutAmount),
        downsideBps: 2_000,
      })
      .accountsStrict({
        user: holder.publicKey,
        tokenMint: Keypair.generate().publicKey,
        treasury,
        policy,
        systemProgram: SystemProgram.programId,
      })
      .signers([holder])
      .rpc();

    const holderBalanceBefore = await provider.connection.getBalance(
      holder.publicKey,
    );
    await sleep(2_000);

    await program.methods
      .settlePolicy(toBn(70_000_000))
      .accountsStrict({
        keeper: keeper.publicKey,
        treasury,
        policy,
        holder: holder.publicKey,
      })
      .signers([keeper])
      .rpc();

    const holderBalanceAfter = await provider.connection.getBalance(
      holder.publicKey,
    );
    const treasuryAccount = await program.account.treasuryVault.fetch(treasury);
    const policyAccount = await program.account.shieldPolicy.fetch(policy);

    assert.equal(holderBalanceAfter - holderBalanceBefore, payoutAmount);
    assert.equal(policyAccount.active, false);
    assert.equal(policyAccount.claimed, true);
    assert.equal(
      treasuryAccount.totalLiquidity.toNumber(),
      depositAmount + premiumPaid - payoutAmount,
    );
    assert.equal(
      treasuryAccount.availableLiquidity.toNumber(),
      depositAmount + premiumPaid - payoutAmount,
    );
    assert.equal(treasuryAccount.premiumRevenue.toNumber(), premiumPaid);
    assert.equal(treasuryAccount.totalClaimsPaid.toNumber(), payoutAmount);
    assert.equal(treasuryAccount.lpTotalDeposits.toNumber(), depositAmount);
  });

  it("withdraws liquidity from an LP position", async () => {
    const { treasury } = await initializeTreasury();
    const owner = await createFundedKeypair();
    const [position] = findPosition(owner.publicKey, treasury);
    const depositAmount = 2 * LAMPORTS_PER_SOL;
    const withdrawAmount = LAMPORTS_PER_SOL / 2;

    await program.methods
      .depositLiquidity(toBn(depositAmount))
      .accountsStrict({
        owner: owner.publicKey,
        treasury,
        position,
        systemProgram: SystemProgram.programId,
      })
      .signers([owner])
      .rpc();

    await program.methods
      .withdrawLiquidity(toBn(withdrawAmount))
      .accountsStrict({
        owner: owner.publicKey,
        treasury,
        position,
      })
      .signers([owner])
      .rpc();

    const treasuryAccount = await program.account.treasuryVault.fetch(treasury);
    const positionAccount =
      await program.account.liquidityPosition.fetch(position);

    assert.equal(
      positionAccount.depositedAmount.toNumber(),
      depositAmount - withdrawAmount,
    );
    assert.equal(
      positionAccount.shares.toNumber(),
      depositAmount - withdrawAmount,
    );
    assert.equal(
      treasuryAccount.totalLiquidity.toNumber(),
      depositAmount - withdrawAmount,
    );
    assert.equal(
      treasuryAccount.availableLiquidity.toNumber(),
      depositAmount - withdrawAmount,
    );
    assert.equal(
      treasuryAccount.lpTotalDeposits.toNumber(),
      depositAmount - withdrawAmount,
    );
  });
});
