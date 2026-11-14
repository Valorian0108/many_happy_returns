// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "./TestStockToken.sol";

/// @title FrozenTestToken
/// @notice Test fixture only. Blocks every transfer out of one holder, used
///         with the escrow address. One test proves the issuer limit: the
///         claim reverts, the refund also reverts, and the escrow cannot
///         override the issuer. This is documented, not hidden: the README
///         states that an issuer freeze can strand a gift and we cannot
///         prevent it.
contract FrozenTestToken is TestStockToken {
    error HolderFrozen(address holder);

    /// @notice The address whose outbound transfers are frozen. Set to the
    ///         escrow in the test.
    address public frozenHolder;

    constructor(
        string memory name_,
        string memory symbol_,
        address registry_
    ) TestStockToken(name_, symbol_, registry_) {}

    function setFrozenHolder(address holder) external onlyDeployer {
        frozenHolder = holder;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && from == frozenHolder) {
            revert HolderFrozen(from);
        }
        super._update(from, to, value);
    }
}
