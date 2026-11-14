// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/// @title IPolicyRegistry
/// @notice Base's PolicyRegistry precompile. Lives at
///         0x8453000000000000000000000000000000000002 on Base Sepolia and Base mainnet.
/// @dev isAuthorized never reverts. A malformed id returns false. A well-formed
///      unknown id is an empty set: BLOCKLIST and INTERSECT return true, ALLOWLIST
///      and UNION return false. See 04-tokens/b20-technical-facts.md Fact 9.
interface IPolicyRegistry {
    /// @notice Returns whether an account is authorized under a policy.
    /// @param policyId the policy id, read from the token for a scope.
    /// @param account the address being checked.
    function isAuthorized(uint64 policyId, address account) external view returns (bool);
}
