use anchor_lang::{
    prelude::*,
    system_program::{transfer, Transfer},
};

use crate::{
    constants::{BASIS_POINTS_DENOMINATOR, POLICY_SEED, TREASURY_SEED},
    error::ShieldFiError,
    state::{PurchaseProtectionArgs, ShieldPolicy, TreasuryVault},
};

#[derive(Accounts)]
#[instruction(args: PurchaseProtectionArgs)]
pub struct BuyProtection<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    /// CHECK: Token mint key is only persisted for settlement metadata.
    pub token_mint: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [TREASURY_SEED, treasury.authority.as_ref()],
        bump = treasury.bump
    )]
    pub treasury: Account<'info, TreasuryVault>,
    #[account(
        init,
        payer = user,
        space = ShieldPolicy::SPACE,
        seeds = [POLICY_SEED, user.key().as_ref(), &args.policy_nonce.to_le_bytes()],
        bump
    )]
    pub policy: Account<'info, ShieldPolicy>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<BuyProtection>, args: PurchaseProtectionArgs) -> Result<()> {
    let treasury = &mut ctx.accounts.treasury;
    require!(!treasury.paused, ShieldFiError::TreasuryPaused);
    require!(args.protected_amount > 0, ShieldFiError::InvalidAmount);
    require!(args.duration_seconds > 0, ShieldFiError::InvalidDuration);
    require!(
        args.trigger_price_e6 < args.entry_price_e6,
        ShieldFiError::InvalidTriggerPrice
    );
    require!(
        (1_000..=5_000).contains(&args.downside_bps)
            && args.downside_bps <= BASIS_POINTS_DENOMINATOR,
        ShieldFiError::InvalidDownsideProtection
    );

    transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            Transfer {
                from: ctx.accounts.user.to_account_info(),
                to: treasury.to_account_info(),
            },
        ),
        args.premium_paid,
    )?;

    let clock = Clock::get()?;
    let policy = &mut ctx.accounts.policy;
    policy.holder = ctx.accounts.user.key();
    policy.token_mint = ctx.accounts.token_mint.key();
    policy.policy_nonce = args.policy_nonce;
    policy.protected_amount = args.protected_amount;
    policy.entry_price_e6 = args.entry_price_e6;
    policy.trigger_price_e6 = args.trigger_price_e6;
    policy.duration_seconds = args.duration_seconds;
    policy.expiry_ts = clock.unix_timestamp + args.duration_seconds as i64;
    policy.premium_paid = args.premium_paid;
    policy.payout_amount = args.payout_amount;
    policy.downside_bps = args.downside_bps;
    policy.bump = ctx.bumps.policy;
    policy.active = true;
    policy.claimed = false;

    treasury.total_liquidity = treasury.total_liquidity.saturating_add(args.premium_paid);
    treasury.available_liquidity = treasury
        .available_liquidity
        .saturating_add(args.premium_paid);
    treasury.premium_revenue = treasury.premium_revenue.saturating_add(args.premium_paid);

    Ok(())
}

