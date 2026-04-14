use anchor_lang::prelude::*;

use crate::{
    constants::TREASURY_SEED,
    error::ShieldFiError,
    state::{ShieldPolicy, TreasuryVault},
};

#[derive(Accounts)]
pub struct SettlePolicy<'info> {
    #[account(mut)]
    pub keeper: Signer<'info>,
    #[account(
        mut,
        seeds = [TREASURY_SEED, treasury.authority.as_ref()],
        bump = treasury.bump
    )]
    pub treasury: Account<'info, TreasuryVault>,
    #[account(mut)]
    pub policy: Account<'info, ShieldPolicy>,
    #[account(mut, address = policy.holder)]
    pub holder: SystemAccount<'info>,
}

pub fn handler(ctx: Context<SettlePolicy>, settlement_price_e6: u64) -> Result<()> {
    let clock = Clock::get()?;
    let treasury = &mut ctx.accounts.treasury;
    let policy = &mut ctx.accounts.policy;

    require!(policy.active, ShieldFiError::PolicyAlreadySettled);
    require!(clock.unix_timestamp >= policy.expiry_ts, ShieldFiError::PolicyNotExpired);

    policy.active = false;

    if settlement_price_e6 > policy.trigger_price_e6 {
        return Ok(());
    }

    require!(
        treasury.available_liquidity >= policy.payout_amount,
        ShieldFiError::InsufficientLiquidity
    );

    {
        let treasury_info = treasury.to_account_info();
        let holder_info = ctx.accounts.holder.to_account_info();
        let mut treasury_lamports = treasury_info.try_borrow_mut_lamports()?;
        let mut holder_lamports = holder_info.try_borrow_mut_lamports()?;

        require!(
            **treasury_lamports >= policy.payout_amount,
            ShieldFiError::InsufficientLiquidity
        );

        **treasury_lamports = (**treasury_lamports).saturating_sub(policy.payout_amount);
        **holder_lamports = (**holder_lamports).saturating_add(policy.payout_amount);
    }

    treasury.total_liquidity = treasury.total_liquidity.saturating_sub(policy.payout_amount);
    treasury.available_liquidity = treasury
        .available_liquidity
        .saturating_sub(policy.payout_amount);
    treasury.total_claims_paid = treasury
        .total_claims_paid
        .saturating_add(policy.payout_amount);
    policy.claimed = true;

    Ok(())
}
