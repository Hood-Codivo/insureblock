use anchor_lang::prelude::*;

#[error_code]
pub enum ShieldFiError {
    #[msg("Treasury operations are currently paused.")]
    TreasuryPaused,
    #[msg("The provided amount must be greater than zero.")]
    InvalidAmount,
    #[msg("Duration must be greater than zero.")]
    InvalidDuration,
    #[msg("Trigger price must be below entry price.")]
    InvalidTriggerPrice,
    #[msg("Downside protection must stay between 10% and 50%.")]
    InvalidDownsideProtection,
    #[msg("The treasury does not have enough available liquidity.")]
    InsufficientLiquidity,
    #[msg("Policy has not reached expiry yet.")]
    PolicyNotExpired,
    #[msg("Policy is already settled.")]
    PolicyAlreadySettled,
    #[msg("LP position does not have enough deposited balance.")]
    InsufficientLpBalance,
    #[msg("Reserve basis points are invalid.")]
    InvalidReserveBps,
}

