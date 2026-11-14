// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "./TestStockToken.sol";

/// @title StricterTestToken
/// @notice Test fixture only. Adds one extra recipient-only revert that the
///         gate does not model. Used in one test to prove the bounded failure:
///         the claim reverts, the gift stays Pending, and the sender can still
///         refund after expiry.
/// @dev The escrow must NOT catch and relabel this revert as Refused. That
///      would hide an unknown issuer check behind a compliance word.
contract StricterTestToken is TestStockToken {
    error StrictlyForbidden(address recipient);

    mapping(address => bool) public strictBlockedRecipients;

    constructor(
        string memory name_,
        string memory symbol_,
        address registry_
    ) TestStockToken(name_, symbol_, registry_) {}

    function setStrictBlockedRecipient(address recipient, bool blocked) external onlyDeployer {
        strictBlockedRecipients[recipient] = blocked;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && strictBlockedRecipients[to]) {
            revert StrictlyForbidden(to);
        }
        super._update(from, to, value);
    }
}
