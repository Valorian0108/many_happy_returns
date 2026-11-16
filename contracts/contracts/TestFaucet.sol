// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title TestFaucet
/// @notice A testnet-only drip box for the five demo stocks, decision 36. Any
///         wallet can take a small fixed pile of each token once per cooldown,
///         so a stranger who connects can run the whole gift circle without
///         asking anyone for tokens. It mints nothing: it only hands out what
///         the shop wallet transferred in, and the shop can take it back.
/// @dev There is deliberately no ETH path here, no pause, no upgrade and no
///      owner beyond the immutable shop address for recover. Refilling needs
///      no function at all: the shop sends tokens straight to this address.
///      Amounts are raw token units, never share counts, like GiftEscrow.
contract TestFaucet {
    using SafeERC20 for IERC20;

    error ZeroAddress();
    error DuplicateToken();
    error UnknownToken();
    error NotReady(uint256 readyAt);
    error NotShop();
    error NothingToRecover();

    /// @notice The five listed stock tokens, fixed at construction.
    uint256 public constant TOKEN_COUNT = 5;

    address public immutable shop;
    uint256 public immutable dripAmount;
    uint256 public immutable cooldown;
    address[TOKEN_COUNT] public tokens;

    mapping(address => bool) public listed;
    /// @dev wallet to token to timestamp of the last drip. Zero means never.
    mapping(address => mapping(address => uint256)) public lastDrip;

    event Dripped(address wallet, address token, uint256 amount);
    event Recovered(address token, uint256 amount);

    /// @param shop_ the wallet that refills and may recover. Immutable.
    /// @param tokens_ exactly five distinct nonzero stock token addresses.
    /// @param dripAmount_ raw units of each token per drip, e.g. 2e8.
    /// @param cooldown_ seconds between drips of the same token per wallet.
    constructor(
        address shop_,
        address[TOKEN_COUNT] memory tokens_,
        uint256 dripAmount_,
        uint256 cooldown_
    ) {
        if (shop_ == address(0)) revert ZeroAddress();
        for (uint256 i = 0; i < TOKEN_COUNT; i++) {
            if (tokens_[i] == address(0)) revert ZeroAddress();
            if (listed[tokens_[i]]) revert DuplicateToken();
            listed[tokens_[i]] = true;
            tokens[i] = tokens_[i];
        }
        shop = shop_;
        dripAmount = dripAmount_;
        cooldown = cooldown_;
    }

    /// @notice Take one fixed pile of one listed token. Reverts inside the
    ///         cooldown with the timestamp when the next drip opens.
    function drip(address token) external {
        if (!listed[token]) revert UnknownToken();
        uint256 readyAt = lastDrip[msg.sender][token] + cooldown;
        if (block.timestamp < readyAt) revert NotReady(readyAt);
        lastDrip[msg.sender][token] = block.timestamp;
        IERC20(token).safeTransfer(msg.sender, dripAmount);
        emit Dripped(msg.sender, token, dripAmount);
    }

    /// @notice Take one fixed pile of every listed token in a single
    ///         transaction. All or nothing: if any one token is still inside
    ///         its cooldown the whole call reverts, so the empty shelf button
    ///         either fills the bag completely or not at all.
    function dripAll() external {
        for (uint256 i = 0; i < TOKEN_COUNT; i++) {
            address token = tokens[i];
            uint256 readyAt = lastDrip[msg.sender][token] + cooldown;
            if (block.timestamp < readyAt) revert NotReady(readyAt);
            lastDrip[msg.sender][token] = block.timestamp;
            IERC20(token).safeTransfer(msg.sender, dripAmount);
            emit Dripped(msg.sender, token, dripAmount);
        }
    }

    /// @notice Read helper for the UI: whether a wallet may drip a token now,
    ///         and the timestamp when it may if not. Unknown tokens return
    ///         false with readyAt zero.
    function canDrip(
        address wallet,
        address token
    ) external view returns (bool allowed, uint256 readyAt) {
        if (!listed[token]) return (false, 0);
        readyAt = lastDrip[wallet][token] + cooldown;
        allowed = block.timestamp >= readyAt;
    }

    /// @notice Shop only. Take tokens back out, for example at season end.
    ///         Refilling needs no function: transfer straight to this address.
    function recover(address token, uint256 amount) external {
        if (msg.sender != shop) revert NotShop();
        if (amount == 0) revert NothingToRecover();
        IERC20(token).safeTransfer(shop, amount);
        emit Recovered(token, amount);
    }
}
