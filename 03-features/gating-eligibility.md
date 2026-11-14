# Eligibility and gating

Rewritten 13 Nov 2026 after verifying the real Base interfaces. The earlier version called `isAuthorized` on the token and hardcoded policy 5. Both were wrong. The old fail-open behaviour is also removed.

## What it is

A check before a token transfer happens. It runs on create, claim and refund. It reads the token's real onchain policy ids and asks the real PolicyRegistry whether each party is authorized.

## Where the check actually lives

Two different contracts:

- The token exposes `policyId(bytes32 scope) returns (uint64)`. It stores a policy id per scope.
- The PolicyRegistry exposes `isAuthorized(uint64 policyId, address account) returns (bool)`. It evaluates the policy.

The token does not expose `isAuthorized`. Calling it there would revert on every real stock token.

Selector note: `policyId(bytes32)` is `0xdb3de624`. That is the one the live tokens answer to. `policyID` is a different selector and is wrong.

## The three scopes

A B20 transfer checks three policies:

- `TRANSFER_SENDER_POLICY` on the `from` address.
- `TRANSFER_RECEIVER_POLICY` on the `to` address.
- `TRANSFER_EXECUTOR_POLICY` on the caller.

The escrow is a holder and a caller, so it appears in these checks:

| Action | from | to | executor |
| - | - | - | - |
| createGift | sender | GiftEscrow | GiftEscrow |
| claimGift | GiftEscrow | recipient | GiftEscrow |
| refundGift | GiftEscrow | sender | GiftEscrow |
| cancelGift | GiftEscrow | sender | GiftEscrow |

If any of the three is not authorized, the transfer would revert. We check before we transfer, so we can refuse cleanly instead.

## Pause

The token exposes `isPaused(uint8 feature)`. Feature 0 is `TRANSFER`. If transfers are paused, the gate refuses with code 5, Paused.

## Fail closed

If the token policy cannot be read, the gate returns false with the Unverified code.

The earlier version returned true when the read failed. That made the compliance check cosmetic. A judge would have seen a gate that says yes when it cannot tell. Removed.

Be precise about what can trigger it, because it is narrower than it looks. Base documents `isAuthorized` as never reverting, and a read on 14 Nov 2026 confirmed it answers for every id tested, including ids that do not exist. So the registry is not the thing that fails.

CORRECTED 14 Nov 2026 during the Phase 1 build: a try/catch alone cannot deliver fail closed. A call to an address with no code succeeds with empty return data and the ABI decode failure escapes the catch, so the gate would revert instead of returning Unverified. The implemented gate checks `stockToken.code.length` and `policyRegistry.code.length` explicitly and returns Unverified when either is zero. The catch clauses remain for contracts that exist but revert. Unverified is also reachable from a token that has code but reverts on `isPaused` or `policyId(bytes32)`.

The dangerous registry behaviour runs the other way and cannot be caught. An unknown policy id that decodes to BLOCKLIST returns true, because an empty blocklist blocks nobody. A wrong id fails open and fails silently, and the refusal demo would become a success demo with no warning. That is why Phase 4 asserts `policyExists(id)` and `isAuthorized(id, demoRecipient) == false` before any token is pointed at a policy. See `04-tokens/b20-technical-facts.md` Fact 9.

## The decision function

`EligibilityGate.checkTransfer(address stockToken, address from, address to, address executor) returns (bool allowed, uint8 code)`

It returns a code from the `Refusal` enum, never a sentence. Reason: the same role is a different person on create and on claim. On create `from` is the user. On claim `from` is the escrow. A sentence baked into the gate is correct in one context and wrong in the other. The code plus the screen is enough to say the right thing.

Order of checks:

1. App blocklist, checked in this order: `from`, `to`, `executor`. If any is on the list, return false with AdminBlocked.
2. Pause. If `isPaused(0)` is true, return false with Paused.
3. Read the three policy ids from the token: sender, receiver, executor.
4. Ask the registry `isAuthorized(id, account)`, sender first, then receiver, then executor. Return false with the matching code, SenderBlocked, ReceiverBlocked or ExecutorBlocked.
5. Otherwise return true with Allowed.

Any revert in steps 2 to 4 returns false with Unverified. Fail closed.

The app blocklist is checked before the token policy. It is our refusal, so it should read as ours, not as the issuer's.

## The app blocklist is additive

The gate's admin blocklist sits on top of the token policy. It can refuse a transfer that the token would allow. It can never allow one the token would refuse.

The whitelist mode is gone. It bypassed the token policy entirely, so flipping one switch silently disabled eligibility.

## The reason codes

- 0 Allowed
- 1 AdminBlocked
- 2 SenderBlocked
- 3 ReceiverBlocked
- 4 ExecutorBlocked
- 5 Paused
- 6 Unverified

The escrow stores and emits the code in `GiftRefused`, and stores it in the gift so the sender can be shown the right sentence later. No copy lives in either contract. The frontend owns all the wording and maps the code per screen.

## Why we check before we transfer

A blocked B20 transfer reverts rather than returning false. If we let the transfer be the thing that discovers ineligibility, the whole claim reverts and nothing is recorded. The gift stays Pending, the recipient gets a failed transaction, and the sender has to wait until expiry to refund. Checking first records the refusal immediately and opens the refund right away. It also keeps the refusal code in the event log.

So the order is: check, then transfer. Never the reverse.

## Sender side too

`approve` is not policy gated on a B20 token. A blocked sender can approve the escrow successfully and then fail on `transferFrom`.

`createGift` checks the sender, the escrow as receiver, and the escrow as executor before it moves any tokens. A blocked sender gets a clear revert with the refusal code, before anything is locked.

## What is real on testnet

The token is ours. The policy registry is not. On Base Sepolia the PolicyRegistry at `0x8453000000000000000000000000000000000002` is the real precompile, with real policies and real decisions.

Our test tokens point at real policies in that registry. So the refusal in the demo is a real registry answer, not a hardcoded list.

We disclose that we are the issuer of the test tokens in the README, the demo video and the hackathon submission. The product UI carries one line, "Demo stocks. Not real shares.", because the public link shows these as holdings and a visitor cannot work that out alone. That line names no machinery. The testnet badge and the issuer notice stay removed. We never claim Coinbase blocked anyone.

## The refusal demo

CRWVc points its receiver policy at a real BLOCKLIST policy with the demo recipient on it.

The recipient tries to claim. The gate asks the registry. The registry returns false. The gift is marked Refused with code 7, ReceiverBlocked. The sender refunds.

The other four tokens use policy 0, the always-allow sentinel, so the success path works.

## What the UI shows

The Inbox calls `GiftEscrow.canClaim(giftId)` before enabling the Claim button. If the answer is no, the button stays disabled and one plain sentence explains why. The recipient is not surprised after signing.

The contract code is never shown raw. The frontend maps each code, per screen:

On Send, the user is the sender, so SenderBlocked means the user:
- AdminBlocked, user on the list: This wallet can't send gifts right now.
- AdminBlocked, user not on the list: This stock can't be sent right now.
- SenderBlocked: You can't send this stock right now.
- ReceiverBlocked or ExecutorBlocked: This stock can't be sent right now.
- Paused: Transfers for this stock are paused. Try again later.
- Unverified: We couldn't check this wallet. Try again later.

On Claim, the user is the recipient and the escrow is the sender, so SenderBlocked and ExecutorBlocked are about the gift, not the user:
- NotAvailable: This gift is no longer available.
- NotYetUnlocked: This gift unlocks on [date].
- Expired: This gift expired on [date].
- AdminBlocked, user on the list: This wallet can't receive gifts right now.
- AdminBlocked, user not on the list: This gift can't be claimed right now.
- SenderBlocked or ExecutorBlocked: This gift can't be claimed right now.
- ReceiverBlocked: This wallet isn't allowed to hold this stock.
- Paused: Transfers for this stock are paused. Try again later.
- Unverified: We couldn't check this wallet. Try again later.

This split is the fix for a real bug. A single shared table showed a recipient "You can't send this stock right now" when the escrow, not the recipient, was the blocked sender. The code carries the fact. The screen knows the role.

The precise code still goes into `GiftRefused`, so a judge reading the event log sees exactly what the registry decided.

The sender sees the plain sentence for the stored refusal code on the sent gift and gets a Refund button.

## Full detail

Contract signatures are in `00-plan/COMPLETE-BUILD-GUIDE.md` section 4. The verified B20 facts and selectors are in `04-tokens/b20-technical-facts.md` and `00-plan/decision-log.md`.
