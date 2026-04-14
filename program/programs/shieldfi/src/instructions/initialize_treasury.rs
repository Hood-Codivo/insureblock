use anchor_lang::prelude::*;

use crate::{
    constants::{BASIS_POINTS_DENOMINATOR, TREASURY_SEED},
    error::ShieldFiError,
    state::TreasuryVault,
};


#[derive(Accounts)]
pub struct InitializeTreasury<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub authority: Signer<'info>,
    #[account(
        init,
        payer = payer,
        space = TreasuryVault::SPACE,
        seeds = [TREASURY_SEED, authority.key().as_ref()],
        bump
    )]
    pub treasury: Account<'info, TreasuryVault>,
    pub system_program: Program<'info, System>,
}


pub fn handler(ctx: Context<InitializeTreasury>, payout_reserve_bps: u16) -> Result<()> {
    require!(
        payout_reserve_bps <= BASIS_POINTS_DENOMINATOR,
        ShieldFiError::InvalidReserveBps
    );


    let treasury = &mut ctx.accounts.treasury;
    treasury.authority = ctx.accounts.authority.key();
    treasury.bump = ctx.bumps.treasury;
    treasury.payout_reserve_bps = payout_reserve_bps;
    treasury.total_liquidity = 0;
    treasury.available_liquidity = 0;
    treasury.premium_revenue = 0;
    treasury.total_claims_paid = 0;
    treasury.lp_total_deposits = 0;
    treasury.paused = false;
    Ok(())
}