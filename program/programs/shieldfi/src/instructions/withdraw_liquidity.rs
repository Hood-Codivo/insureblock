use anchor_lang::prelude::*;

use crate::{
    constants::{LP_POSITION_SEED, TREASURY_SEED},
    error::ShieldFiError,
    state::{LiquidityPosition, TreasuryVault},
};

#[derive(Accounts)]
pub struct WithdrawLiquidity<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        mut,
        seeds = [TREASURY_SEED, treasury.authority.as_ref()],
        bump = treasury.bump
    )]
    pub treasury: Account<'info, TreasuryVault>,
    #[account(
        mut,
        seeds = [LP_POSITION_SEED, owner.key().as_ref(), treasury.key().as_ref()],
        bump = position.bump,
        constraint = position.owner == owner.key()
    )]
    pub position: Account<'info, LiquidityPosition>,
}

pub fn handler(ctx: Context<WithdrawLiquidity>, amount: u64) -> Result<()> {
    require!(amount > 0, ShieldFiError::InvalidAmount);
    require!(
        ctx.accounts.position.deposited_amount >= amount,
        ShieldFiError::InsufficientLpBalance
    );
    require!(
        ctx.accounts.treasury.available_liquidity >= amount,
        ShieldFiError::InsufficientLiquidity
    );

    {
        let treasury_info = ctx.accounts.treasury.to_account_info();
        let owner_info = ctx.accounts.owner.to_account_info();
        let mut treasury_lamports = treasury_info.try_borrow_mut_lamports()?;
        let mut owner_lamports = owner_info.try_borrow_mut_lamports()?;

        require!(
            **treasury_lamports >= amount,
            ShieldFiError::InsufficientLiquidity
        );

        **treasury_lamports = (**treasury_lamports).saturating_sub(amount);
        **owner_lamports = (**owner_lamports).saturating_add(amount);
    }

    let position = &mut ctx.accounts.position;
    position.deposited_amount = position.deposited_amount.saturating_sub(amount);
    position.shares = position.shares.saturating_sub(amount);

    let treasury = &mut ctx.accounts.treasury;
    treasury.total_liquidity = treasury.total_liquidity.saturating_sub(amount);
    treasury.available_liquidity = treasury.available_liquidity.saturating_sub(amount);
    treasury.lp_total_deposits = treasury.lp_total_deposits.saturating_sub(amount);

    Ok(())
}
