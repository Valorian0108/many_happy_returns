// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

/// @title IB20Policy
/// @notice The policy surface of a B20 stock token. The token answers which
///         policy governs a scope and whether a feature is paused. It does not
///         answer isAuthorized; that lives in the PolicyRegistry.
/// @dev Selector note: policyId(bytes32) is 0xdb3de624. Do not rename it to
///      policyID, that is a different selector and live tokens do not answer it.
interface IB20Policy {
    /// @notice Returns the policy id governing a scope, e.g. TRANSFER_RECEIVER_POLICY.
    /// @param scope keccak256 of the policy scope name.
    function policyId(bytes32 scope) external view returns (uint64);

    /// @notice Returns whether a pausable feature is currently paused.
    /// @param feature PausableFeature ordinal. TRANSFER is 0, per Base's B20Constants.
    function isPaused(uint8 feature) external view returns (bool);
}
