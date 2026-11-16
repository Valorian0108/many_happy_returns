import { parseAbi } from "viem";

// GiftEscrow: the read path is the two indexed view calls plus a getGift
// multicall. Events are the audit trail, not the list source.
export const giftEscrowAbi = parseAbi([
  "function getGiftsBySender(address sender) view returns (uint256[])",
  "function getGiftsByRecipient(address recipient) view returns (uint256[])",
  "function getGift(uint256 giftId) view returns ((uint256 giftId, address sender, address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message, uint8 status, uint8 refusalReason))",
  "function canClaim(uint256 giftId) view returns (bool allowed, uint8 code)",
  "function createGift(address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message) returns (uint256 giftId)",
  "function claimGift(uint256 giftId) returns (bool)",
  "function refundGift(uint256 giftId)",
  "function cancelGift(uint256 giftId)",
  "function eligibilityGate() view returns (address)",
  "error TransferNotAllowed(uint8 code)",
  "event GiftCreated(uint256 giftId, address sender, address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate)",
  "event GiftClaimed(uint256 giftId, address recipient, uint256 amount)",
  "event GiftRefused(uint256 giftId, address recipient, uint8 code)",
  "event GiftRefunded(uint256 giftId, address sender, uint256 amount)",
  "event GiftCancelled(uint256 giftId, address sender, uint256 amount)",
]);

export const eligibilityGateAbi = parseAbi([
  "function blockedAddresses(address) view returns (bool)",
  "function checkTransfer(address stockToken, address from, address to, address executor) view returns (bool allowed, uint8 code)",
]);

// TestFaucet, decision 36. canDrip returns the reopen timestamp so the empty
// state can name the day instead of shrugging.
export const testFaucetAbi = parseAbi([
  "function canDrip(address wallet, address token) view returns (bool allowed, uint256 readyAt)",
  "function drip(address token)",
  "function dripAll()",
]);

// The B20 transfer surface we read for display. uiMultiplier is read live per
// token and never assumed to be 1e18: NVDAc on mainnet is not.
export const stockTokenAbi = parseAbi([
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function uiMultiplier() view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
]);
