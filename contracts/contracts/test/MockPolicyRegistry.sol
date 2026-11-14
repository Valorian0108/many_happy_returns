// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/// @title MockPolicyRegistry
/// @notice Local test fixture only. Never deployed to Base Sepolia. Sepolia
///         uses the real registry at 0x8453000000000000000000000000000000000002.
/// @dev Mirrors the real registry's semantics that matter to us: isAuthorized
///      never reverts, and an empty policy authorizes everyone (an empty
///      BLOCKLIST blocks nobody). So the default answer is true, and tests
///      block specific (policyId, account) pairs.
///
///      The flip helper exists for the canClaim-true-then-claim-refused race:
///      isAuthorized is called through staticcall, so the state change must be
///      a separate transaction between the two calls. That is exactly how the
///      real race happens, and the test reproduces it faithfully.
contract MockPolicyRegistry {
    /// @dev blocked[policyId][account]. Default false, so default authorized.
    mapping(uint64 => mapping(address => bool)) private blocked;

    /// @notice Never reverts, like the real registry.
    function isAuthorized(uint64 policyId, address account) external view returns (bool) {
        return !blocked[policyId][account];
    }

    /// @notice Sets the blocked state for one (policyId, account) pair.
    function setBlocked(uint64 policyId, address account, bool value) external {
        blocked[policyId][account] = value;
    }

    /// @notice Flips the blocked state for one (policyId, account) pair.
    ///         Called as its own transaction between two reads, to reproduce
    ///         the eligibility race between canClaim and claimGift.
    function flip(uint64 policyId, address account) external {
        blocked[policyId][account] = !blocked[policyId][account];
    }
}
