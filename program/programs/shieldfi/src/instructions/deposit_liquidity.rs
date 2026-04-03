use anchor_lang::{
    prelude::*,
    system_program::{transfer, Transfer},
};

use crate::{
    constants::{LP_POSITION_SEED, TREASURY_SEED},
    error::ShieldFiError,
    state::{LiquidityPosition, TreasuryVault},
};

#[derive(Accounts)]
pub struct DepositLiquidity<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        mut,
        seeds = [TREASURY_SEED, treasury.authority.as_ref()],
        bump = treasury.bump
    )]
    pub treasury: Account<'info, TreasuryVault>,
    #[account(
        init_if_needed,
        payer = owner,
        space = LiquidityPosition::SPACE,
        seeds = [LP_POSITION_SEED, owner.key().as_ref(), treasury.key().as_ref()],
        bump
    )]
    pub position: Account<'info, LiquidityPosition>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<DepositLiquidity>, amount: u64) -> Result<()> {
    require!(amount > 0, ShieldFiError::InvalidAmount);

    transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            Transfer {
                from: ctx.accounts.owner.to_account_info(),
                to: ctx.accounts.treasury.to_account_info(),
            },
        ),
        amount,
    )?;

    let position = &mut ctx.accounts.position;
    if position.owner == Pubkey::default() {
        position.owner = ctx.accounts.owner.key();
        position.treasury = ctx.accounts.treasury.key();
        position.bump = ctx.bumps.position;
    }

    position.deposited_amount = position.deposited_amount.saturating_add(amount);
    position.shares = position.shares.saturating_add(amount);

    let treasury = &mut ctx.accounts.treasury;
    treasury.total_liquidity = treasury.total_liquidity.saturating_add(amount);
    treasury.available_liquidity = treasury.available_liquidity.saturating_add(amount);
    treasury.lp_total_deposits = treasury.lp_total_deposits.saturating_add(amount);

    Ok(())
}

