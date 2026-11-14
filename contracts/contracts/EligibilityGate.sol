// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "./interfaces/IB20Policy.sol";
import "./interfaces/IPolicyRegistry.sol";

/// @title EligibilityGate
/// @notice Checks whether a stock token transfer is allowed. Reads the token's
///         policy ids and asks the real Base PolicyRegistry about the sender,
///         receiver and executor scopes, plus the transfer pause flag. Also
///         holds an app-level admin blocklist that can refuse a transfer on top
///         of the token policy, never instead of it.
/// @dev Returns refusal codes, never sentences. All human copy lives in the
///      frontend decode tables. The canonical Refusal enum is defined here;
///      GiftEscrow stores and passes the codes through.
contract EligibilityGate {
    /// @notice The canonical refusal codes. The escrow maps these into its own
    ///         ClaimCode enum with an explicit switch.
    enum Refusal {
        Allowed,         // 0
        AdminBlocked,    // 1  one of the three addresses is on the app blocklist
        SenderBlocked,   // 2  the from address failed its policy
        ReceiverBlocked, // 3  the to address failed its policy
        ExecutorBlocked, // 4  the caller failed its policy
        Paused,          // 5  transfers are paused for this stock
        Unverified       // 6  the policy read failed
    }

    // Scope constants, keccak256 of the role names. Confirmed against Base's
    // B20Constants reference on 14 Nov 2026, byte for byte.
    bytes32 public constant TRANSFER_SENDER_POLICY =
        0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5;
    bytes32 public constant TRANSFER_RECEIVER_POLICY =
        0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363;
    bytes32 public constant TRANSFER_EXECUTOR_POLICY =
        0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8;

    /// @dev PausableFeature ordinal of TRANSFER, confirmed 0 against Base's docs.
    uint8 public constant TRANSFER_PAUSE_FEATURE = 0;

    address public admin;
    address public policyRegistry;

    /// @notice App-level blocklist. Additive only: it can refuse a transfer the
    ///         token policy would allow. It can never allow one the policy refuses.
    mapping(address => bool) public blockedAddresses;

    event AddressBlocked(address addr);
    event AddressUnblocked(address addr);

    error NotAdmin();
    error ZeroAddress();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    /// @param _policyRegistry Base PolicyRegistry. On Sepolia and mainnet that is
    ///        0x8453000000000000000000000000000000000002. Locally, a mock.
    constructor(address _policyRegistry) {
        if (_policyRegistry == address(0)) revert ZeroAddress();
        admin = msg.sender;
        policyRegistry = _policyRegistry;
    }

    /// @notice Checks a whole transfer: sender scope for `from`, receiver scope
    ///         for `to`, executor scope for `executor`, plus the transfer pause.
    /// @dev The app blocklist is checked before the token policy on purpose: it
    ///      is our own refusal and should read as ours, not the issuer's.
    ///      Steps 4 to 8 are individually fail-closed: any revert while reading
    ///      the token or the registry returns Unverified. Note that isAuthorized
    ///      itself never reverts, so Unverified in practice comes from an
    ///      unreadable token or a wrong registry address. See Fact 9.
    /// @param stockToken the stock token address.
    /// @param from the address the tokens would leave.
    /// @param to the address the tokens would arrive at.
    /// @param executor the address that would call the transfer.
    /// @return allowed true only when every check passes.
    /// @return code a value from the Refusal enum.
    function checkTransfer(
        address stockToken,
        address from,
        address to,
        address executor
    ) external view returns (bool allowed, uint8 code) {
        // 1 to 3: app blocklist, ours before the issuer's.
        if (blockedAddresses[from]) return (false, uint8(Refusal.AdminBlocked));
        if (blockedAddresses[to]) return (false, uint8(Refusal.AdminBlocked));
        if (blockedAddresses[executor]) return (false, uint8(Refusal.AdminBlocked));

        // 4: transfer pause flag on the token. Fail closed.
        // The code-length checks are load-bearing: try/catch does NOT catch a
        // call to an address with no code. Such a call "succeeds" with empty
        // return data, and the ABI decode then fails inside this contract with
        // a revert that escapes the catch. Without these checks the gate would
        // revert instead of returning Unverified.
        if (stockToken.code.length == 0) return (false, uint8(Refusal.Unverified));
        if (policyRegistry.code.length == 0) return (false, uint8(Refusal.Unverified));

        try IB20Policy(stockToken).isPaused(TRANSFER_PAUSE_FEATURE) returns (bool paused) {
            if (paused) return (false, uint8(Refusal.Paused));
        } catch {
            return (false, uint8(Refusal.Unverified));
        }

        // 5: read the three policy ids from the token. Fail closed.
        uint64 senderId;
        uint64 receiverId;
        uint64 executorId;
        try IB20Policy(stockToken).policyId(TRANSFER_SENDER_POLICY) returns (uint64 id) {
            senderId = id;
        } catch {
            return (false, uint8(Refusal.Unverified));
        }
        try IB20Policy(stockToken).policyId(TRANSFER_RECEIVER_POLICY) returns (uint64 id) {
            receiverId = id;
        } catch {
            return (false, uint8(Refusal.Unverified));
        }
        try IB20Policy(stockToken).policyId(TRANSFER_EXECUTOR_POLICY) returns (uint64 id) {
            executorId = id;
        } catch {
            return (false, uint8(Refusal.Unverified));
        }

        // 6 to 8: ask the registry. isAuthorized never reverts on the real
        // registry; the catch exists for a misconfigured registry address.
        try IPolicyRegistry(policyRegistry).isAuthorized(senderId, from) returns (bool ok) {
            if (!ok) return (false, uint8(Refusal.SenderBlocked));
        } catch {
            return (false, uint8(Refusal.Unverified));
        }
        try IPolicyRegistry(policyRegistry).isAuthorized(receiverId, to) returns (bool ok) {
            if (!ok) return (false, uint8(Refusal.ReceiverBlocked));
        } catch {
            return (false, uint8(Refusal.Unverified));
        }
        try IPolicyRegistry(policyRegistry).isAuthorized(executorId, executor) returns (bool ok) {
            if (!ok) return (false, uint8(Refusal.ExecutorBlocked));
        } catch {
            return (false, uint8(Refusal.Unverified));
        }

        // 9: everything passed.
        return (true, uint8(Refusal.Allowed));
    }

    /// @notice Adds an address to the app blocklist.
    /// @param addr the address to block.
    function blockAddress(address addr) external onlyAdmin {
        blockedAddresses[addr] = true;
        emit AddressBlocked(addr);
    }

    /// @notice Removes an address from the app blocklist.
    /// @param addr the address to unblock.
    function unblockAddress(address addr) external onlyAdmin {
        blockedAddresses[addr] = false;
        emit AddressUnblocked(addr);
    }
}
