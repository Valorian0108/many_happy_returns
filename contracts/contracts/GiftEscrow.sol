// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./EligibilityGate.sol";

/// @title GiftEscrow
/// @notice Holds stock tokens during gifting. Manages create, claim, refund and
///         cancel. Expiry is a date check, not an onchain write: there is no
///         Expired status, the UI derives the badge from expiryDate.
/// @dev There is no admin on this contract. No rescue function, no upgrade
///      function, no owner. That is deliberate: it keeps custody clear. Tokens
///      move only through createGift, claimGift, refundGift and cancelGift.
///      Amounts are raw token units, never share counts.
contract GiftEscrow is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum GiftStatus {
        Pending,
        Claimed,
        Refused,
        Refunded,
        Cancelled
    }

    /// @notice The escrow's own refusal codes, returned by canClaim and stored
    ///         in refusalReason. Fixed values, no arithmetic derivation. Codes
    ///         5 to 10 are the gate's Refusal values mapped by an explicit
    ///         switch, so the frontend has exactly one decode table per screen.
    enum ClaimCode {
        Allowed,         // 0  claimable
        NotAvailable,    // 1  not pending
        NotYetUnlocked,  // 2
        Expired,         // 3
        NoGift,          // 4  never shown
        AdminBlocked,    // 5
        SenderBlocked,   // 6  on claim this is the escrow, not the user
        ReceiverBlocked, // 7  on claim this is the recipient, the user
        ExecutorBlocked, // 8  on claim this is the escrow
        Paused,          // 9
        Unverified       // 10
    }

    struct Gift {
        uint256 giftId;
        address sender;
        address recipient;
        address stockToken;
        uint256 amount;
        uint256 unlockDate;
        uint256 expiryDate;
        string message;
        GiftStatus status;
        uint8 refusalReason;
    }

    mapping(uint256 => Gift) public gifts;
    mapping(address => uint256[]) private sentGiftIds;
    mapping(address => uint256[]) private receivedGiftIds;
    uint256 public nextGiftId;

    /// @dev Immutable: set once in the constructor, never has a setter.
    address public immutable eligibilityGate;

    /// @dev Message length cap in bytes, not characters, so emoji cannot
    ///      disagree with the UI. The UI counts UTF-8 bytes the same way.
    uint256 public constant MESSAGE_LIMIT = 280;

    // Gate refusal codes 1 to 6 pass through here on create, so the Send
    // screen decodes them with the gate table. The event name says which.
    error TransferNotAllowed(uint8 code);

    error ZeroAddress();
    error ZeroAmount();
    error UnlockInPast();
    error ExpiryBeforeUnlock();
    error MessageTooLong();
    error NoGift();
    error NotPending();
    error NotUnlocked();
    error ClaimExpired();
    error NotRecipient();
    error NotSender();
    error NotRefundable();
    error UnlockPassed();

    event GiftCreated(
        uint256 giftId,
        address sender,
        address recipient,
        address stockToken,
        uint256 amount,
        uint256 unlockDate,
        uint256 expiryDate
    );
    event GiftClaimed(uint256 giftId, address recipient, uint256 amount);
    event GiftRefused(uint256 giftId, address recipient, uint8 code);
    event GiftRefunded(uint256 giftId, address sender, uint256 amount);
    event GiftCancelled(uint256 giftId, address sender, uint256 amount);

    /// @param _eligibilityGate the EligibilityGate that decides every transfer.
    constructor(address _eligibilityGate) {
        if (_eligibilityGate == address(0)) revert ZeroAddress();
        eligibilityGate = _eligibilityGate;
        nextGiftId = 1;
    }

    /// @notice Locks tokens into a new gift for a recipient.
    /// @dev Checks the sender, the escrow as receiver and the escrow as
    ///      executor through the gate before anything moves. It does NOT check
    ///      the recipient: a recipient who cannot legally receive is the case
    ///      the product exists to handle, and that refusal is recorded at
    ///      claim, not reverted here. On a gate refusal this reverts with
    ///      TransferNotAllowed(code) and nothing is locked.
    /// @param recipient who may claim the gift. Never checked at create.
    /// @param stockToken the stock token address. Any ERC-20 with the B20
    ///        policy surface works; the five-token list lives in the frontend.
    /// @param amount raw token units. Never a share count.
    /// @param unlockDate 0 means unlock immediately, stored as block.timestamp.
    ///        A non-zero value must not be in the past.
    /// @param expiryDate must be strictly greater than the effective unlock.
    /// @param message optional note, max 280 bytes.
    /// @return giftId the id of the created gift.
    function createGift(
        address recipient,
        address stockToken,
        uint256 amount,
        uint256 unlockDate,
        uint256 expiryDate,
        string calldata message
    ) external nonReentrant returns (uint256 giftId) {
        if (recipient == address(0)) revert ZeroAddress();
        if (stockToken == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();

        uint256 effectiveUnlock = unlockDate == 0 ? block.timestamp : unlockDate;
        if (effectiveUnlock < block.timestamp) revert UnlockInPast();
        if (expiryDate <= effectiveUnlock) revert ExpiryBeforeUnlock();
        if (bytes(message).length > MESSAGE_LIMIT) revert MessageTooLong();

        // Check before any tokens move: on a B20, approve is not policy gated,
        // so a successful approval proves nothing about the transfer that
        // follows. A refusal here reverts cleanly with the gate's code.
        (bool allowed, uint8 code) = EligibilityGate(eligibilityGate).checkTransfer(
            stockToken,
            msg.sender,
            address(this),
            address(this)
        );
        if (!allowed) revert TransferNotAllowed(code);

        IERC20(stockToken).safeTransferFrom(msg.sender, address(this), amount);

        giftId = nextGiftId;
        gifts[giftId] = Gift({
            giftId: giftId,
            sender: msg.sender,
            recipient: recipient,
            stockToken: stockToken,
            amount: amount,
            unlockDate: effectiveUnlock,
            expiryDate: expiryDate,
            message: message,
            status: GiftStatus.Pending,
            refusalReason: 0
        });
        sentGiftIds[msg.sender].push(giftId);
        receivedGiftIds[recipient].push(giftId);
        nextGiftId = giftId + 1;

        emit GiftCreated(
            giftId,
            msg.sender,
            recipient,
            stockToken,
            amount,
            effectiveUnlock,
            expiryDate
        );
    }

    /// @notice Called by the recipient to take ownership of a gift.
    /// @dev An ineligible claim does NOT revert. A revert would undo the
    ///      Refused write and the event, and the gift would strand as Pending
    ///      until expiry. Instead the refusal is recorded, GiftRefused fires,
    ///      and the call returns false, so the sender can refund immediately.
    ///      The gate is checked BEFORE the transfer: a blocked B20 transfer
    ///      reverts rather than returning false, and check-first is what makes
    ///      the refusal path the one that fires. This ordering is load-bearing.
    ///      The stored refusalReason and the GiftRefused code are ClaimCode
    ///      values, mapped from the gate's Refusal by an explicit switch, so
    ///      the frontend decodes them with the single Claim table.
    /// @param giftId the gift to claim.
    /// @return success true when the tokens moved to the recipient, false when
    ///         the claim was refused and recorded.
    function claimGift(uint256 giftId) external nonReentrant returns (bool success) {
        Gift storage g = gifts[giftId];
        if (g.sender == address(0)) revert NoGift();
        if (g.status != GiftStatus.Pending) revert NotPending();
        if (block.timestamp < g.unlockDate) revert NotUnlocked();
        if (block.timestamp >= g.expiryDate) revert ClaimExpired();
        if (msg.sender != g.recipient) revert NotRecipient();

        (bool allowed, uint8 gateCode) = EligibilityGate(eligibilityGate).checkTransfer(
            g.stockToken,
            address(this),
            msg.sender,
            address(this)
        );

        if (!allowed) {
            uint8 mapped = _toClaimCode(gateCode);
            g.status = GiftStatus.Refused;
            g.refusalReason = mapped;
            emit GiftRefused(giftId, msg.sender, mapped);
            return false;
        }

        g.status = GiftStatus.Claimed;
        IERC20(g.stockToken).safeTransfer(msg.sender, g.amount);
        emit GiftClaimed(giftId, msg.sender, g.amount);
        return true;
    }

    /// @notice Returns a refused or expired gift to its sender, in one
    ///         transaction. There is no separate checkExpiry step.
    /// @dev No eligibility check on the refund path, ever. The tokens go back
    ///      to the person who already held them, and adding a gate here would
    ///      create a second way to strand a gift. The token's own issuer policy
    ///      still applies to the transfer itself; that limit is disclosed.
    /// @param giftId the gift to refund.
    function refundGift(uint256 giftId) external nonReentrant {
        Gift storage g = gifts[giftId];
        if (msg.sender != g.sender) revert NotSender();
        bool refused = g.status == GiftStatus.Refused;
        bool pendingExpired = g.status == GiftStatus.Pending &&
            block.timestamp >= g.expiryDate;
        if (!refused && !pendingExpired) revert NotRefundable();

        g.status = GiftStatus.Refunded;
        IERC20(g.stockToken).safeTransfer(g.sender, g.amount);
        emit GiftRefunded(giftId, g.sender, g.amount);
    }

    /// @notice Lets the sender pull back a Pending gift before it unlocks.
    /// @dev Cancel closes at unlock, so the sender cannot pull a gift out from
    ///      under a recipient who can already claim. Before unlock the
    ///      recipient has no exercisable claim, so a wrong address can be
    ///      corrected. Immediate-unlock gifts have no cancel window.
    /// @param giftId the gift to cancel.
    function cancelGift(uint256 giftId) external nonReentrant {
        Gift storage g = gifts[giftId];
        if (msg.sender != g.sender) revert NotSender();
        if (g.status != GiftStatus.Pending) revert NotPending();
        if (block.timestamp >= g.unlockDate) revert UnlockPassed();

        g.status = GiftStatus.Cancelled;
        IERC20(g.stockToken).safeTransfer(g.sender, g.amount);
        emit GiftCancelled(giftId, g.sender, g.amount);
    }

    /// @notice The single call the UI uses before enabling the Claim button.
    ///         Keeps the eligibility logic in one place instead of duplicating
    ///         it in the frontend.
    /// @param giftId the gift to check.
    /// @return allowed true only when the recipient could claim right now.
    /// @return code a ClaimCode value explaining a refusal.
    function canClaim(uint256 giftId) external view returns (bool allowed, uint8 code) {
        Gift storage g = gifts[giftId];
        if (g.sender == address(0)) return (false, uint8(ClaimCode.NoGift));
        if (g.status != GiftStatus.Pending) return (false, uint8(ClaimCode.NotAvailable));
        if (block.timestamp < g.unlockDate) return (false, uint8(ClaimCode.NotYetUnlocked));
        if (block.timestamp >= g.expiryDate) return (false, uint8(ClaimCode.Expired));

        (bool gateAllowed, uint8 gateCode) = EligibilityGate(eligibilityGate).checkTransfer(
            g.stockToken,
            address(this),
            g.recipient,
            address(this)
        );
        if (gateAllowed) return (true, uint8(ClaimCode.Allowed));
        return (false, _toClaimCode(gateCode));
    }

    /// @notice Returns the full gift record.
    /// @param giftId the gift to read.
    function getGift(uint256 giftId) external view returns (Gift memory) {
        return gifts[giftId];
    }

    /// @notice Returns only this sender's gift ids, from an index array
    ///         maintained by createGift. Does NOT loop over every gift.
    /// @dev This is the UI read path. Events are the audit trail, not the list
    ///      source: the public Sepolia RPC caps eth_getLogs at a 200-block range.
    function getGiftsBySender(address sender) external view returns (uint256[] memory) {
        return sentGiftIds[sender];
    }

    /// @notice Returns only this recipient's gift ids, from an index array
    ///         maintained by createGift. Does NOT loop over every gift.
    function getGiftsByRecipient(address recipient) external view returns (uint256[] memory) {
        return receivedGiftIds[recipient];
    }

    /// @dev Explicit switch from the gate's Refusal enum to this contract's
    ///      ClaimCode enum. No arithmetic offsets: a silent shift between the
    ///      two code systems would mislabel every refusal in the UI.
    function _toClaimCode(uint8 gateCode) private pure returns (uint8) {
        EligibilityGate.Refusal refusal = EligibilityGate.Refusal(gateCode);
        if (refusal == EligibilityGate.Refusal.Allowed) return uint8(ClaimCode.Allowed);
        if (refusal == EligibilityGate.Refusal.AdminBlocked) return uint8(ClaimCode.AdminBlocked);
        if (refusal == EligibilityGate.Refusal.SenderBlocked) return uint8(ClaimCode.SenderBlocked);
        if (refusal == EligibilityGate.Refusal.ReceiverBlocked) return uint8(ClaimCode.ReceiverBlocked);
        if (refusal == EligibilityGate.Refusal.ExecutorBlocked) return uint8(ClaimCode.ExecutorBlocked);
        if (refusal == EligibilityGate.Refusal.Paused) return uint8(ClaimCode.Paused);
        if (refusal == EligibilityGate.Refusal.Unverified) return uint8(ClaimCode.Unverified);
        // An unknown gate code must never decode as something benign.
        return uint8(ClaimCode.Unverified);
    }
}
