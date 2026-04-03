use anchor_lang::prelude::*;

pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use instructions::*;
use state::PurchaseProtectionArgs;

declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkgMQHg6i4GL5");

#[program]
pub mod shieldfi {
    use super::*;

    pub fn initialize_treasury(
        ctx: Context<InitializeTreasury>,
        payout_reserve_bps: u16,
    ) -> Result<()> {
        instructions::initialize_treasury::handler(ctx, payout_reserve_bps)
    }

    pub fn buy_protection(
        ctx: Context<BuyProtection>,
        args: PurchaseProtectionArgs,
    ) -> Result<()> {
        instructions::buy_protection::handler(ctx, args)
    }

    pub fn settle_policy(ctx: Context<SettlePolicy>, settlement_price_e6: u64) -> Result<()> {
        instructions::settle_policy::handler(ctx, settlement_price_e6)
    }

    pub fn deposit_liquidity(ctx: Context<DepositLiquidity>, amount: u64) -> Result<()> {
        instructions::deposit_liquidity::handler(ctx, amount)
    }

    pub fn withdraw_liquidity(ctx: Context<WithdrawLiquidity>, amount: u64) -> Result<()> {
        instructions::withdraw_liquidity::handler(ctx, amount)
    }
}
