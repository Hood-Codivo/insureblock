use anchor_lang::prelude::*;

#[account]
pub struct TreasuryVault {
    pub authority: Pubkey,
    pub bump: u8,
    pub payout_reserve_bps: u16,
    pub total_liquidity: u64,
    pub available_liquidity: u64,
    pub premium_revenue: u64,
    pub total_claims_paid: u64,
    pub lp_total_deposits: u64,
    pub paused: bool,
}

impl TreasuryVault {
    pub const SPACE: usize = 8 + core::mem::size_of::<Self>();
}

#[account]
pub struct ShieldPolicy {
    pub holder: Pubkey,
    pub token_mint: Pubkey,
    pub policy_nonce: u64,
    pub protected_amount: u64,
    pub entry_price_e6: u64,
    pub trigger_price_e6: u64,
    pub duration_seconds: u64,
    pub expiry_ts: i64,
    pub premium_paid: u64,
    pub payout_amount: u64,
    pub downside_bps: u16,
    pub bump: u8,
    pub active: bool,
    pub claimed: bool,
}

impl ShieldPolicy {
    pub const SPACE: usize = 8 + core::mem::size_of::<Self>();
}

#[account]
pub struct LiquidityPosition {
    pub owner: Pubkey,
    pub treasury: Pubkey,
    pub deposited_amount: u64,
    pub shares: u64,
    pub bump: u8,
}

impl LiquidityPosition {
    pub const SPACE: usize = 8 + core::mem::size_of::<Self>();
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct PurchaseProtectionArgs {
    pub policy_nonce: u64,
    pub protected_amount: u64,
    pub entry_price_e6: u64,
    pub trigger_price_e6: u64,
    pub duration_seconds: u64,
    pub premium_paid: u64,
    pub payout_amount: u64,
    pub downside_bps: u16,
}

