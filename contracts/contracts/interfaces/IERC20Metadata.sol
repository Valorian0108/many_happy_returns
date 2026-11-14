// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/// @title IERC20Metadata (B20 extras)
/// @notice Reads display metadata from a stock token. The escrow itself only
///         needs the ERC-20 transfer surface from OpenZeppelin's IERC20; this
///         local interface exists for the B20-specific extras.
/// @dev uiMultiplier must be read live per token. Never assume 1e18: NVDAc on
///      mainnet currently returns 1.00053793957637e18 (measured 14 Nov 2026).
interface IERC20Metadata {
    /// @notice Token decimals. Live stock tokens use 8.
    function decimals() external view returns (uint8);

    /// @notice Token symbol, e.g. "NVDAc".
    function symbol() external view returns (string memory);

    /// @notice Display multiplier, ERC-8056. uiAmount = rawAmount * uiMultiplier / 1e18.
    function uiMultiplier() external view returns (uint256);
}
