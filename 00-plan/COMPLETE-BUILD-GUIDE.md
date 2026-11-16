# COMPLETE BUILD GUIDE
## Stocks Maxxing Season - Giftable Stock Tokens

---

## 1. PRODUCT OVERVIEW

### What this is
A web app on Base Sepolia where users send stock tokens to each other as gifts. The frontend shows each token as a cartoon character image. Recipients claim gifts. If a recipient cannot receive the token, the claim is refused cleanly and the sender gets the token back.

On testnet the five tokens are ours, because Coinbase does not deploy stock tokens there. They implement the same policy surface as the real B20 tokens and point at real policies in the real Sepolia registry. The escrow and the gate do not change between testnet and mainnet.

### What this is not
- Not an NFT project. No minting. No burning. No wrapper contracts.
- Not a lending protocol. No borrowing. No interest.
- Not an index or basket product. No portfolios.
- Not a prediction market. No betting.
- Not a trading agent. No automated execution.
- Not a community platform. No feeds. No leaderboards. No social features.

### Why this exists
Base's Stocks Maxxing hackathon Track 1.4 asks for: "Package a stock position as a gift, with a message and an optional unlock date. Check the recipient's eligibility before they claim. Make clear who owns the assets before acceptance, when unclaimed gifts expire, and how senders get refunds if a recipient can't legally receive them."

This product covers each of those asks: a gift with a message and dates, an eligibility check before claim, custody shown before acceptance, expiry, and a clean refund when a claim is refused or a gift expires. It adds a cancel for the sender before unlock, because sending to the wrong address is a real case. Nothing else.

### Track
Meme and Community Economies (Track 1), idea 1.4 Giftable stock collectibles.

The track is about memes and communities around tokenized equities. This product is a gifting layer, not a community platform. The cartoon character is the gift's identity. Sending someone the Nvidia character with a message and a date is the meme action. The eligibility gate is what makes handing a stock token to another person safe. No feed is added to chase the track. See the note on testnet in section 14.

The meme has to be shown, not argued. The gift card is the unit: cartoon, message, unlock date. The demo opens on the card and closes on it, and the submission uses one still of it as the image. That is the meme layer. No share button, no feed, no card generator. None are needed for 1.4, and each one adds scope without adding to the flow.

### Timeline
November 13 to December 5, 2026. 23 days inclusive. One person building with AI assistance. The phase plan in section 8 uses 20 days and leaves 3 days of buffer.

---

## 2. CORE CONCEPT

### The stock token is the asset
On mainnet, users hold ERC-20 stock tokens on Base: NVDAc, MSTRc, AAPLc, TSLAc, CRWVc. These are issued by Coinbase Onchain SPV Ltd, regulated by ADGM. Each token represents beneficial interest in the underlying stock.

On Base Sepolia there are no stock tokens. This build deploys five ERC-20 test tokens with the same symbols, 8 decimals and the same policy surface. They point at policies we create in the real Sepolia PolicyRegistry. We are the issuer of the test tokens, and we say so. The escrow and the gate are the same code that would run against the real tokens.

### The cartoon image is the UI layer
The frontend maps each stock token address to a cartoon character image. NVDAc shows as a cartoon Nvidia character. MSTRc shows as a cartoon Strategy character. The image is static frontend artwork. It is not onchain. It is not an NFT. It is just how the token looks in the app.

### Gifting is the core action
A sender locks stock tokens into an escrow contract. The contract holds them until the recipient claims or the gift expires. If the recipient cannot claim due to eligibility restrictions, the sender refunds and gets the tokens back.

### Eligibility is checked onchain
Before any transfer, the contract asks the token for its policy ids and asks the real PolicyRegistry whether each party is authorized.

The token exposes `policyId(bytes32 scope)`. The registry exposes `isAuthorized(uint64 policyId, address account)`. The token does not expose `isAuthorized`. The earlier spec called it there and would have reverted on every real token.

Three scopes are checked: the sender, the receiver and the executor. The escrow is a holder and a caller, so it appears in those checks on create, claim and refund. The transfer pause flag is checked too.

If a party is not authorized, the gift is marked Refused and the claim returns false. It does not revert, because a revert would undo the Refused status and strand the gift. The gate also carries an app-level admin blocklist that can refuse on top of the token policy. It never replaces or bypasses the token policy.

If the policy cannot be read, the gate fails closed and refuses with code 6, Unverified. The earlier spec failed open, which made the check cosmetic.

---

## 3. USER FLOWS

### Flow 1: Sender creates a gift

**Step 1:** User opens the app and connects their wallet on Base Sepolia.

**Step 2:** User sees their stock token balances on the Home screen. Each balance shows the cartoon image, token symbol, and amount.

**Step 3:** User clicks "Send Gift" button.

**Step 4:** Send Gift screen opens. User selects which stock token to send from a dropdown showing their balances.

**Step 5:** User enters recipient wallet address. The app validates the address format (0x followed by 40 hex characters). If invalid, shows error: "That doesn't look like a wallet address."

**Step 6:** User types a message. Optional. Max 280 bytes. The UI counts UTF-8 bytes so emoji do not disagree with the contract. Stored onchain as a string.

**Step 7:** User chooses when the gift unlocks. This is optional. "Unlock immediately" sends 0, and the contract stores the current time. Otherwise the user picks a future date, defaulting to 7 days from now. The user also picks an expiry date, defaulting to 30 days after unlock. Expiry must be after unlock. The old spec used one date for both, which made the claim window zero length and let anyone expire a claimable gift one second after unlock. Fixed 13 Nov 2026. The optional immediate unlock matches 1.4's wording.

**Step 8:** User clicks "Send Gift" button.

**Step 9:** Wallet popup asks user to approve the stock token transfer to the GiftEscrow contract. User approves.

**Step 10:** Wallet popup asks user to sign the createGift transaction. User signs.

**Step 11:** Transaction is broadcast to Base Sepolia. UI shows loading spinner.

**Step 12:** Transaction confirms. UI shows success message: "Gift sent! Recipient can claim between [unlock date] and [expiry date]."

**Step 13:** Gift appears in sender's "Sent Gifts" list on Home screen with status "pending."

If the gate refuses on create, the transaction reverts with `TransferNotAllowed(code)`, nothing is locked, and the Send screen shows the sentence for that code from the Send table in section 5. The sender can fix the problem and try again.

### Flow 2: Recipient claims a gift

**Step 1:** Recipient opens the app and connects their wallet on Base Sepolia.

**Step 2:** Home screen shows "Incoming Gifts" section. Each gift shows: cartoon image of the stock, amount, sender address (truncated), message, unlock date, expiry date, and claim button.

**Step 3:** If current date is before unlock date, claim button is disabled and shows: "Unlocks on [date]."

**Step 4:** If current date is at or after unlock and before expiry, the app calls `canClaim(giftId)`. The button is enabled only if it returns true. If it returns false, the button stays disabled and the sentence for the returned code is shown. At or after expiry, the button is disabled and shows "Expired."

**Step 5:** Recipient clicks "Claim" button.

**Step 6:** Wallet popup asks recipient to sign the claimGift transaction. Recipient signs.

**Step 7:** Transaction is broadcast. GiftEscrow calls EligibilityGate.checkTransfer(token, escrow, recipient, escrow).

**Step 8:** EligibilityGate reads the token's three policy ids, asks the real PolicyRegistry whether the sender (the escrow), the receiver (the recipient) and the executor (the escrow) are authorized, and checks the transfer pause flag. If any check is false or cannot be read, it returns false with a refusal code.

**Step 9:** If EligibilityGate returns true, GiftEscrow transfers the raw token amount from escrow to the recipient. Gift status changes to "claimed." Transaction succeeds.

**Step 10:** If EligibilityGate returns false, gift status changes to "refused", the refusal code is stored, and Event emitted: GiftRefused(giftId, recipient, code). The transaction SUCCEEDS, it does not revert. A revert would undo the status change and strand the gift with no refund path. Corrected 13 Nov 2026.

**Step 11:** On success, UI shows: "Claimed! [amount] [symbol] added to your balance."

**Step 12:** On refusal, UI shows: "This gift can't be claimed." plus the plain sentence for the returned code from the Claim table in section 5, plus "The person who sent it can get their stocks back."

**Step 13:** Claimed gifts disappear from Inbox. Gift appears in recipient's balance on Home screen.

### Flow 3: Sender refunds a failed gift

**Step 1:** Sender opens the app and connects their wallet.

**Step 2:** Home screen shows "Sent Gifts" section. Each gift shows: cartoon image, recipient address, amount, status, and action button.

**Step 3:** If status is "refused," or the status is "pending" and the expiry date has passed, the action button shows "Refund."

**Step 4:** Sender clicks "Refund" button.

**Step 5:** Wallet popup asks sender to sign the refundGift transaction. Sender signs.

**Step 6:** Transaction is broadcast. GiftEscrow transfers stock tokens from escrow back to sender's wallet. Gift status changes to "refunded."

**Step 7:** UI shows: "Refunded! [amount] [symbol] returned to your balance."

**Step 8:** Gift disappears from Sent Gifts list or shows the "Returned" badge with no action button.

### Flow 4: Gift expires

**Step 1:** Sender creates a gift with an unlock date and an expiry date.

**Step 2:** Unlock date passes. Recipient never claims. Expiry date passes.

**Step 3:** The UI shows the "Expired" badge because the date has passed. A frontend load cannot change onchain state, and it does not need to. The status stays Pending until the refund.

**Step 4:** Sender sees "Refund" button on Home screen.

**Step 5:** Sender clicks Refund. refundGift accepts a Pending gift past its expiry date and returns the tokens in one transaction. There is no separate checkExpiry transaction. Corrected 13 Nov 2026.

The sender cannot pull a gift back before expiry unless the claim was already refused. There is no early exit, and the app does not offer one. That is deliberate: an early exit would either need a gate check on the refund path, which creates a second way to strand a gift, or no check at all, which lets a sender take back a gift the recipient can already claim. So a gift the sender believes is unclaimable returns at expiry, not before.

### Flow 5: Sender cancels a gift before unlock

**Step 1:** Sender opens the app and sees a Pending gift in Sent Gifts.

**Step 2:** If the unlock date has not passed, the action button shows "Cancel."

**Step 3:** Sender clicks Cancel and signs cancelGift.

**Step 4:** The tokens return to the sender in one transaction. Status becomes Cancelled.

**Step 5:** After unlock, Cancel is gone. The recipient can claim, so the sender cannot pull the gift back.

### Who owns the assets before acceptance

This is the question Track 1.4 asks explicitly, so the app answers it in plain words and the README repeats it.

- While a gift is Pending, the GiftEscrow contract holds the tokens. It is the technical custodian.
- The sender keeps a right to cancel before unlock, and a right to refund after a refusal or after expiry. If the gift unlocks immediately, the cancel right is gone from the start.
- The recipient has a conditional claim. It becomes exercisable at unlock and ends at expiry.
- Neither party can move the tokens outside those rules. There is no admin rescue function on the escrow.
- That guarantee is scoped to the escrow. The token's own issuer controls still apply. The issuer can pause transfers or change a policy, and if it blocks the escrow or the sender, a return transfer can fail. We cannot override that, and the README says so plainly.
- On claim, ownership transfers to the recipient.
- On refund or cancel, ownership returns to the sender.
- Corporate actions follow the raw units held in escrow. There is no separate dividend ledger. Whoever receives the gift receives the adjusted value.

The Send screen shows this before the sender signs and the Claim modal shows it before the recipient signs, both in the plain wording from section 5. The full answer, including the technical custodian and the absence of an admin rescue function, lives in the README and the demo. The UI never says "escrow" or "contract".

---

## 4. SMART CONTRACTS

### Contract 1: GiftEscrow.sol

**Purpose:** Holds stock tokens during gifting. Manages create, claim, refund and cancel. Expiry is a date check, not an onchain write.

**State variables:**
```solidity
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

enum GiftStatus {
    Pending,
    Claimed,
    Refused,
    Refunded,
    Cancelled
}

mapping(uint256 => Gift) public gifts;
mapping(address => uint256[]) private sentGiftIds;
mapping(address => uint256[]) private receivedGiftIds;
uint256 public nextGiftId;
address public immutable eligibilityGate;
```

**Refusal codes**

The gate returns a number, not a sentence. Why: the same transfer role means different things on create and on claim. On claim the sender role is the escrow, not the user. A single string is correct in one context and wrong in the other. The contract returns a code, and the screen that made the call turns the code into the right sentence. Only the screen knows which role the user actually played.

The canonical `Refusal` enum is defined in `EligibilityGate`, listed under Contract 2 below. The escrow stores the number and passes it through unchanged. No copy lives in either contract. The decode tables are in section 5, one per screen.

`error TransferNotAllowed(uint8 code);`

The escrow reverts with this when `createGift` is refused. It carries the gate code, so the frontend can decode it with the same numeric table. Clients should decode it with the ABI, not by matching a message string.

**Functions:**

**constructor(address _eligibilityGate)**
- Requires: `_eligibilityGate != address(0)`
- Sets eligibilityGate address. It is `immutable`, because it is set once and never has a setter.
- Initializes nextGiftId to 1

There is no admin on GiftEscrow. No rescue function, no upgrade function, no owner. That is deliberate: it keeps custody clear.

**createGift(address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message) external nonReentrant**
- Requires: recipient != address(0)
- Requires: stockToken != address(0)
- Requires: amount > 0
- unlockDate is optional. 0 means unlock immediately. Otherwise it must be in the future.
- Computes `effectiveUnlock = unlockDate == 0 ? block.timestamp : unlockDate`
- Requires: effectiveUnlock >= block.timestamp, so a past non-zero date reverts
- Requires: expiryDate > effectiveUnlock
- Requires: bytes(message).length <= 280 (bytes, not characters, so emoji cannot disagree with the UI)
- Calls EligibilityGate(eligibilityGate).checkTransfer(stockToken, msg.sender, address(this), address(this)). This checks the sender, the escrow as receiver, and the escrow as executor, plus the transfer pause flag. Added 13 Nov 2026. Reason: on a B20 token `approve` is not policy gated, so a successful approval proves nothing about the transfer that follows. A blocked sender would approve fine and then fail opaquely on transferFrom. Checking here turns that into a clear revert before any tokens move, so nothing can get stuck.
- If the gate returns a non-zero refusal code, reverts with `TransferNotAllowed(uint8 code)`. Nothing is locked. The frontend decodes the error and shows the create-screen sentence for that code from the section 5 map. No string is passed through the contract.
- Transfers amount of stockToken from msg.sender to this contract using SafeERC20.safeTransferFrom
- Creates new Gift struct with status Pending and refusalReason 0
- Stores in gifts mapping with nextGiftId
- Appends the id to sentGiftIds[msg.sender] and receivedGiftIds[recipient]
- Increments nextGiftId
- Emits event: GiftCreated(giftId, sender, recipient, stockToken, amount, unlockDate, expiryDate). The unlockDate in the event is the effective value, so 0 is stored and emitted as block.timestamp.

Note: `amount` is always raw token units, never a human share count. A corporate action moves the display multiplier and never the raw balance, so raw units are the correct thing to escrow and a split cannot break an unclaimed gift. The frontend converts a user-entered share count into raw units before calling this, using raw = uiAmount * 1e18 / uiMultiplier with the multiplier read live from the token. Display goes the other way: uiAmount = rawAmount * uiMultiplier / 1e18. Never assume the multiplier is 1e18: NVDAc on mainnet currently returns 1.00053793957637e18, measured 14 Nov 2026. The contract never sees a share count.

**claimGift(uint256 giftId) external nonReentrant returns (bool success)**

CORRECTED 13 Nov 2026. The previous version of this spec had a fatal bug. It said to set status to Refused, emit GiftRefused, and then revert. A revert undoes every state change in the call, including the status write and the event log. The gift would have stayed Pending forever with no event emitted, and refundGift would never be callable because it requires a Refused gift or a Pending gift past expiry. Every ineligible gift would have been stranded with its tokens locked in escrow and no exit. That is the exact failure this product exists to prevent.

The corrected behaviour is that an ineligible claim does not revert. It records the refusal and returns false.

- Requires: gifts[giftId].status == Pending
- Requires: block.timestamp >= gifts[giftId].unlockDate
- Requires: block.timestamp < gifts[giftId].expiryDate
- Requires: msg.sender == gifts[giftId].recipient
- Calls EligibilityGate(eligibilityGate).checkTransfer(gifts[giftId].stockToken, address(this), msg.sender, address(this))
- If checkTransfer returns a non-zero code:
  - Maps the gate code to the escrow's ClaimCode with an explicit switch (gate 1 to 6 become ClaimCode 5 to 10)
  - Sets gifts[giftId].status = Refused
  - Sets gifts[giftId].refusalReason = the MAPPED ClaimCode, not the raw gate code. CLARIFIED 14 Nov 2026: the sender and the recipient both decode a refusal with the Claim table, so the stored value and the event must be ClaimCode values. The two code systems overlap on 1 to 4 with different meanings, and storing the raw gate code would make code 2 decode as "not yet unlocked" when it meant SenderBlocked.
  - Emits event: GiftRefused(giftId, msg.sender, mappedCode)
  - Returns false
  - Does NOT revert. The transaction succeeds and the Refused status persists so the sender can refund.
- If checkTransfer returns Allowed:
  - Transfers gifts[giftId].amount of stockToken from this contract to msg.sender
  - Sets gifts[giftId].status = Claimed
  - Emits event: GiftClaimed(giftId, msg.sender, amount)
  - Returns true

Note on why the check comes before the transfer: a blocked B20 transfer reverts rather than returning false. If we transferred first and let the token discover ineligibility, the whole call would revert, nothing would be recorded, and the sender would have to wait until expiry to refund. Checking first records the refusal immediately and opens the refund right away. Check first, then transfer. This ordering is load-bearing.

Note on the frontend: because a refused claim is a successful transaction, the wallet shows success. The frontend must determine the outcome before sending, by simulating with eth_call, and must read the return value or the GiftRefused event afterwards to show the refusal modal. The eligibility state is also shown before the Claim button is ever enabled, so the recipient is not surprised.

**refundGift(uint256 giftId) external nonReentrant**
- Requires: msg.sender == gifts[giftId].sender
- Requires: status == Refused, OR (status == Pending AND block.timestamp >= expiryDate)
- Transfers gifts[giftId].amount of stockToken from this contract to msg.sender
- Sets gifts[giftId].status = Refunded
- Emits event: GiftRefunded(giftId, msg.sender, amount)

A Pending gift past expiry can be refunded in one transaction. There is no separate checkExpiry step. A frontend load cannot change onchain state, and it does not need to.

Expiry is a date, not a status. The contract has no Expired state, because nothing would write it without an extra transaction that could be used to grief the claim window. The UI shows a gray "Expired" badge when a Pending gift is past its expiry date. refundGift handles it directly and sets Refunded. Removed from the enum 13 Nov 2026 so there is no dead state to mislead a reader.

There is no eligibility check on the refund path. The tokens go back to the person who already held them. Adding a gate there would create a second way to strand a gift. The token's own policy still applies to the transfer, and we disclose that an issuer block on the original sender would still block the return.

**cancelGift(uint256 giftId) external nonReentrant**
- Requires: msg.sender == gifts[giftId].sender
- Requires: status == Pending
- Requires: block.timestamp < gifts[giftId].unlockDate
- Transfers gifts[giftId].amount of stockToken from this contract to msg.sender
- Sets gifts[giftId].status = Cancelled
- Emits event: GiftCancelled(giftId, msg.sender, amount)

Cancel is closed after unlock, so the sender cannot pull a gift out from under a recipient who can already claim. Before unlock the recipient has no exercisable claim, so a wrong address can be corrected.

**canClaim(uint256 giftId) external view returns (bool allowed, uint8 code)**
- Reads the gift
- If sender is address(0), returns (false, 4) meaning no gift. Never shown.
- If status is not Pending, returns (false, 1) meaning no longer available
- If before unlock, returns (false, 2) meaning not yet unlocked
- If at or after expiry, returns (false, 3) meaning expired
- Otherwise calls EligibilityGate(eligibilityGate).checkTransfer(stockToken, address(this), recipient, address(this))
- Returns true when the gate returns Allowed. Otherwise returns false and the gate's code.

The escrow codes are fixed and do not collide with the gate codes. `canClaim` returns this enum, with explicit values so nothing is derived by arithmetic:

```solidity
enum ClaimCode {
    Allowed,          // 0  claimable
    NotAvailable,     // 1  not pending
    NotYetUnlocked,   // 2
    Expired,          // 3
    NoGift,           // 4  never shown
    AdminBlocked,     // 5
    SenderBlocked,    // 6  on claim this is the escrow, not the user
    ReceiverBlocked,  // 7  on claim this is the recipient, the user
    ExecutorBlocked,  // 8  on claim this is the escrow
    Paused,           // 9
    Unverified        // 10
}
```

The mapping from the gate's `Refusal` to `ClaimCode` is a small explicit switch. The full decode table, per screen, is in section 5.

This is the single call the UI uses before enabling the Claim button. It keeps the eligibility logic in one place instead of duplicating it in the frontend.

The escrow is token-agnostic. It does not hardcode the five token addresses. The five-token limit lives in the frontend token list. This keeps the contract simple and lets it support any B20 stock token without a redeployment. The UI only displays and offers the five supported tokens.

### Why create reverts and claim returns false

The rule is simple: revert when no state exists yet, return false when the refusal must persist.

- On create, the gift does not exist yet and no tokens are locked. If the gate refuses, the transaction reverts, nothing needs cleaning up, and the sender sees a clear message. Reverting is correct.
- On claim, the gift exists and the tokens are already locked. If the claim reverted, the Refused write and the event would be undone, and the gift would stay Pending with no immediate refund. So the refusal is recorded, the event fires, and the call returns false.
- This asymmetry is deliberate. It is not an inconsistency. It follows from what state exists at the moment of refusal.

### Why createGift does not check the recipient

The recipient may be unable to receive the stock. That is the case the product exists to handle. Checking the recipient at create time would turn a clean refusal into a create-time revert and delete the demo. So create checks only the sender, the escrow as receiver, and the escrow as executor. The recipient is checked at claim, and a refusal there is recorded and refundable.

### The gate must check at least what the token checks

`claimGift` checks the gate before it calls `safeTransfer`. That only prevents a token-side revert if the gate's check is a superset of the token's check.

On our test tokens it is, because the token enforces exactly the three scopes and the transfer pause that the gate reads, and nothing else. On a real B20 the documented transfer gates are the same three scopes and the pause. This is an assumption, not a proof, so we test it. Phase 1 adds two deliberately stricter test tokens that revert for reasons the gate does not model. The result depends on the extra check:

- If the extra check blocks the recipient only, the claim reverts, the gift stays Pending, and the sender can refund after expiry. The failure is bounded.
- If the extra check blocks the escrow's outbound transfers in general, the refund can also revert. We cannot override the issuer. That is the issuer-controls caveat, and the README states it.

So the no-stranding guarantee is scoped. The escrow cannot strand a gift through its own logic. The token issuer can still freeze one, and we say so instead of pretending otherwise.

We do not catch token-side reverts and relabel them as Refused. That would hide an accounting bug or an unknown issuer check behind a compliance word. A token-side revert is shown to the user as a failed claim, and the gift stays refundable when the token allows it.

**getGift(uint256 giftId) external view returns (Gift)**
- Returns the full Gift struct

**getGiftsBySender(address sender) external view returns (uint256[])**
- Returns only that sender's gift ids, from an index array maintained by `createGift`
- Does NOT loop over every gift in the contract

**getGiftsByRecipient(address recipient) external view returns (uint256[])**
- Returns only that recipient's gift ids, from an index array maintained by `createGift`

**Index state:**
```solidity
mapping(address => uint256[]) private sentGiftIds;
mapping(address => uint256[]) private receivedGiftIds;
```
`createGift` appends the new id to `sentGiftIds[sender]` and `receivedGiftIds[recipient]`. The UI multicalls `getGift(id)` for each returned id.

**Read path:** the UI lists gifts from these two indexed view calls. It does NOT build lists from event logs.

This was changed on 14 Nov 2026 after measuring the public RPC. `https://sepolia.base.org` rejects `eth_getLogs` outside a 200-block range with error `-32614`. At roughly 2 second blocks that is about six and a half minutes of history per request, so an event-sourced list would need hundreds of sequential requests on every page load. An earlier revision of this plan said the UI reads events and demoted these functions to debug helpers. That was adopted without testing the RPC, and testing it killed it.

Events are still emitted for every state change. They are the audit trail on the explorer and the proof in the demo video. They are not the UI's list source.

The old full-scan loop over every gift is also gone. It was an unbounded view call that grew with total contract usage rather than with one user's activity.

**Events:**
- GiftCreated(uint256 giftId, address sender, address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate)
- GiftClaimed(uint256 giftId, address recipient, uint256 amount)
- GiftRefused(uint256 giftId, address recipient, uint8 code)
- GiftRefunded(uint256 giftId, address sender, uint256 amount)
- GiftCancelled(uint256 giftId, address sender, uint256 amount)

### Contract 2: EligibilityGate.sol

**Purpose:** Checks whether a token transfer is allowed. Reads the token's policy ids and asks the real PolicyRegistry about the sender, receiver and executor, plus the transfer pause flag.

**State variables:**
```solidity
address public admin;
address public policyRegistry;
mapping(address => bool) public blockedAddresses;

enum Refusal {
    Allowed,          // 0
    AdminBlocked,     // 1  one of the three addresses is on the app blocklist
    SenderBlocked,    // 2  the from address failed its policy
    ReceiverBlocked,  // 3  the to address failed its policy
    ExecutorBlocked,  // 4  the caller failed its policy
    Paused,           // 5  transfers are paused for this stock
    Unverified        // 6  the policy read failed
}
```

**Constructor(address _policyRegistry)**
- Requires: `_policyRegistry != address(0)`
- Sets admin to msg.sender
- Sets policyRegistry to the real Base PolicyRegistry. On Sepolia and mainnet that is 0x8453000000000000000000000000000000000002.

**checkTransfer(address stockToken, address from, address to, address executor) external view returns (bool allowed, uint8 code)**

This replaces the old checkEligibility function. It checks the whole transfer, not one address. It returns a code from the `Refusal` enum, never a sentence, because the same role means a different person on create and on claim.

Order:
1. If blockedAddresses[from] is true, return (false, AdminBlocked).
2. If blockedAddresses[to] is true, return (false, AdminBlocked).
3. If blockedAddresses[executor] is true, return (false, AdminBlocked).
4. If the token's transfer pause flag is set, return (false, Paused).
5. Read the three policy ids from the token: sender, receiver, executor.
6. If isAuthorized(senderId, from) is false, return (false, SenderBlocked).
7. If isAuthorized(receiverId, to) is false, return (false, ReceiverBlocked).
8. If isAuthorized(executorId, executor) is false, return (false, ExecutorBlocked).
9. Otherwise return (true, Allowed).

Any revert in steps 4 to 8 is caught and returned as (false, Unverified). Fail closed.

CORRECTED 14 Nov 2026, during the Phase 1 build, by a failing test. The try/catch alone does not deliver fail-closed. A call to an address with no code does not revert: it succeeds with empty return data, and the ABI decode then fails inside the caller with a revert that escapes the catch entirely. The gate would have reverted instead of returning Unverified, which is exactly what the unit test caught. The implemented fix is an explicit code-length check before the try/catch: if `stockToken.code.length == 0` or `policyRegistry.code.length == 0`, return (false, Unverified) immediately. The catch clauses remain for a token or registry that has code but reverts.

Be precise about what can actually revert here, because it is narrower than it looks. Base documents `isAuthorized` as never reverting, and a read on 14 Nov 2026 confirmed it answers for every id tested, including ids that do not exist. So steps 6 to 8 do not fail on the real registry. `Unverified` is reachable from the two code-length checks, from a token that has code but reverts on `isPaused` or `policyId(bytes32)`, and from a misconfigured registry that has code but reverts. Fail closed is still correct and still needed. It just is not the registry that triggers it.

The more dangerous registry behaviour is the opposite one, and it is not catchable: an unknown policy id that decodes to BLOCKLIST returns true, because an empty blocklist blocks nobody. A wrong id therefore fails open, silently. That is why `policyExists` is a required pre-flight check in Phase 4 and not an optional confirmation. See `04-tokens/b20-technical-facts.md` Fact 9.

The app blocklist is checked before the token policy on purpose: it is our own refusal, and it should read as ours, not as the issuer's.

**canClaim(uint256 giftId)** is on GiftEscrow, not here. It calls checkTransfer with the gift's token, the escrow as sender, the recipient as receiver, and the escrow as executor. The UI uses it before enabling Claim.

**blockAddress(address addr) external**
- Requires: msg.sender == admin
- Sets blockedAddresses[addr] = true
- Emits event: AddressBlocked(addr)

**unblockAddress(address addr) external**
- Requires: msg.sender == admin
- Sets blockedAddresses[addr] = false
- Emits event: AddressUnblocked(addr)

No whitelist mode. No allowedAddressesOverride. Removed because it bypassed the token policy entirely.

**Events:**
- AddressBlocked(address addr)
- AddressUnblocked(address addr)

**Why the gate reads the registry, not the token**

The token exposes policyId(bytes32 scope) returns uint64. The registry exposes isAuthorized(uint64 policyId, address account) returns bool. The token does not expose isAuthorized. The old spec called it there and would have reverted on every real B20 token.

Selector note: policyId(bytes32) is 0xdb3de624. That is the selector every live stock token answers to. policyID is a different selector and is wrong.

**Why fail closed**

The old spec returned true when the policy read failed. That made the compliance check cosmetic: a gate that says yes when it cannot tell. On testnet the registry is real, so the read should succeed. If it does not, refusing is the honest answer.

**Constants**

The three scope ids are keccak of the role names and match Base's B20Constants.sol:
- TRANSFER_SENDER_POLICY 0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5
- TRANSFER_RECEIVER_POLICY 0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363
- TRANSFER_EXECUTOR_POLICY 0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8

The TRANSFER pause feature is enum value 0.

**Testnet note**

On Base Sepolia the PolicyRegistry is real. Our five test tokens point at real policies created in it. The refusal demo uses a real BLOCKLIST policy with the demo recipient on it, so the decision comes from the real precompile, not a hardcoded list. We are the issuer of the test tokens and we say so.

### Test fixture: TestStockToken.sol

This is not a product contract. It is the one substitution in the build, so its fidelity is load bearing. It must model the transfer surface of a B20 closely enough that the gate and the escrow behave the same way they would against the real token.

**Surface**

```solidity
contract TestStockToken is ERC20 {
    address public immutable registry;

    mapping(bytes32 => uint64) private policies;
    bool private transferPaused;
    uint256 private multiplier = 1e18;

    constructor(string name, string symbol, address registry_) ERC20(name, symbol) { ... }

    function decimals() public pure override returns (uint8) { return 8; }
    function policyId(bytes32 scope) external view returns (uint64);
    function isPaused(uint8 feature) external view returns (bool);
    function uiMultiplier() external view returns (uint256);

    function setPolicy(bytes32 scope, uint64 id) external;      // deployer only
    function setTransferPaused(bool paused) external;          // deployer only, test control
    function setUiMultiplier(uint256 m) external;              // deployer only, test control
    function mint(address to, uint256 amount) external;        // deployer only

    function transfer(address to, uint256 amount) public override returns (bool);
    function transferFrom(address from, address to, uint256 amount) public override returns (bool);
}
```

**Fidelity rules**

- `policyId(bytes32)` returns the stored id for that scope. Unset scopes return 0, which is the allow-all sentinel. Selector `0xdb3de624`.
- `isPaused(uint8)` returns the transfer pause flag for feature 0. Other feature values return false. Selector `0xbc61e733`.
- `uiMultiplier()` returns the stored multiplier, defaulting to 1e18. Selector `0xa60bf13d`. The default is a deliberate simplification, not fidelity: NVDAc on mainnet currently returns 1.00053793957637e18, so a non-1 multiplier is a live, real condition, not a hypothetical. On Sepolia, set at least one test token's multiplier to a non-1 value so the frontend conversion is exercised against it. See `04-tokens/b20-technical-facts.md` Fact 4.
- `decimals()` returns 8, like the live stock tokens.
- `transfer` and `transferFrom` both call the same enforcement before moving anything:
  1. If `transferPaused`, revert `ContractPaused(0)`, matching B20's `ContractPaused(uint8 feature)` with `TRANSFER` as feature 0.
  2. Read `TRANSFER_SENDER_POLICY`, `TRANSFER_RECEIVER_POLICY`, `TRANSFER_EXECUTOR_POLICY` from this token.
  3. Call `IPolicyRegistry(registry).isAuthorized(id, account)` for `from`, `to` and `msg.sender`, in that order.
  4. If any returns false, revert `PolicyForbids(scope, policyId)`, the exact B20 error, selector `0xa43fec12`.
- The fixture declares `error ContractPaused(uint8 feature)` and `error PolicyForbids(bytes32 policyScope, uint64 policyId)`. The gate checks first, so the UI never sees these. They exist for fidelity, for the stricter-token test, and for a judge who reads the contract.
- The token reads the registry in its constructor argument. On Sepolia, that argument is the real registry `0x8453000000000000000000000000000000000002`. Locally, it is the mock. The token has no other registry path.
- `approve` is not gated, matching a B20.
- `mint` and the setters are deployer only. Nobody else can mint or change policy.

**Why this matters**

The escrow's claim path checks the gate first, then calls `safeTransfer`. That only works if the token would have reverted for the same reason the gate refuses. This fixture makes that true by construction: the token checks exactly the three scopes and the transfer pause, and nothing extra. It reverts at transfer time, as a B20 does. So the gate and the token agree, and the `Refused` path is the one that fires.

**Stricter variants, used only in tests**

Two fixtures inherit the test token:

- `StricterTestToken` adds one extra recipient-only revert that the gate does not model. One test proves the bounded failure: the claim reverts, the gift stays Pending, and the sender can still refund after expiry.
- `FrozenTestToken` blocks every transfer out of the escrow. One test proves the issuer limit: the refund also reverts, and the escrow cannot override it. This is documented, not hidden.

The escrow does not catch and relabel either revert.

### Interface: IB20Policy.sol

**Purpose:** Read the token's policy ids and pause state. The token does not answer isAuthorized.

```solidity
interface IB20Policy {
    function policyId(bytes32 scope) external view returns (uint64);
    function isPaused(uint8 feature) external view returns (bool);
}
```

Selector check: policyId(bytes32) is 0xdb3de624. Do not rename it to policyID.

### Interface: IPolicyRegistry.sol

**Purpose:** Ask the real registry whether an account is authorized under a policy.

```solidity
interface IPolicyRegistry {
    function isAuthorized(uint64 policyId, address account) external view returns (bool);
}
```

Registry address: 0x8453000000000000000000000000000000000002 on Base Sepolia and Base mainnet.

### Interface: IERC20Metadata.sol

**Purpose:** Read the display multiplier and token metadata. The escrow itself only needs the ERC-20 transfer surface.

```solidity
interface IERC20Metadata {
    function decimals() external view returns (uint8);
    function symbol() external view returns (string memory);
    function uiMultiplier() external view returns (uint256);
}
```

### Interface: IERC20.sol

Do not write a local ERC-20 interface for the escrow. Import OpenZeppelin's `IERC20` and `SafeERC20`. The local `contracts/interfaces/` folder only holds the B20 extras: `policyId(bytes32)`, `isPaused(uint8)` and `uiMultiplier()`. A duplicate local `IERC20` would collide with the OpenZeppelin import and is one more thing to keep in sync.

All token movements inside `GiftEscrow` go through `SafeERC20.safeTransferFrom` and `SafeERC20.safeTransfer`, so a token that returns false or returns nothing cannot silently fail.

---

## 5. FRONTEND SCREENS

### Plain language rule

Base is understood by web2 users because the interface hides the machinery. This app follows that. No user-facing string names the infrastructure.

Banned in UI copy: escrow, contract, smart contract, registry, policy, token policy, gas, revert, transaction hash, chain, testnet, mainnet, precompile, decimals, raw units, uiMultiplier.

Allowed because they are normal words: wallet, address, send, claim, unlock, expire, refund, return, cancel, stock, gift, message.

Where the machinery matters, the UI says what happened to the user's stocks, not how. The contracts keep a precise refusal code for the event log and the block explorer. The frontend maps each code to one plain sentence, per screen.

Two exceptions, both actionable:
- The network switch prompt names the network, because the user cannot act without it.
- The wallet connector is RainbowKit and it names the network itself. We do not duplicate it in our own top bar.

**The one disclosure line**

Every screen carries a small footer: "Demo stocks. Not real shares."

This is not the testnet badge or the issuer notice that were removed in decision 55. Those named the machinery. This one names nothing but the fact that the assets are not real, which is the one thing a visitor to the public link cannot work out for themselves. It uses no banned word. It says "stocks", not "tokens", because that is the word the rest of the app uses.

Placement: bottom of the page, centered, Inter regular, 12px, gray #888. It sits under the content and never interrupts a flow. It is present on Home, Send Gift, Inbox and the Claim modal.

Why it is here: hiding the machinery and hiding that this is a demo are two different things. The first is good design. The second would make the build's honesty depend on someone opening the README. The live link is public and shows NVDAc and MSTRc as holdings, so the caveat travels with the page.

**Refusal code to copy map**

The contract never returns a sentence. It returns a code. The same code means a different thing depending on which screen made the call, because the roles are different. On Send, the user is the sender. On Claim, the user is the recipient and the escrow is the sender. One shared table was wrong in exactly those cases, so there are two tables.

Codes from the gate, used by the Send screen when `createGift` reverts with `TransferNotAllowed`:

| Code | Send screen text |
| - | - |
| 1 AdminBlocked, user is blocklisted | This wallet can't send gifts right now. |
| 1 AdminBlocked, user is not blocklisted | This stock can't be sent right now. |
| 2 SenderBlocked | You can't send this stock right now. |
| 3 ReceiverBlocked | This stock can't be sent right now. |
| 4 ExecutorBlocked | This stock can't be sent right now. |
| 5 Paused | Transfers for this stock are paused. Try again later. |
| 6 Unverified | We couldn't check this wallet. Try again later. |

Codes from `canClaim`, used by the Claim modal and the Inbox:

| Code | Claim text |
| - | - |
| 1 NotAvailable | This gift is no longer available. |
| 2 NotYetUnlocked | This gift unlocks on [date]. |
| 3 Expired | This gift expired on [date]. |
| 4 NoGift | Never shown. The UI only checks gifts it read. |
| 5 AdminBlocked, user is blocklisted | This wallet can't receive gifts right now. |
| 5 AdminBlocked, user is not blocklisted | This gift can't be claimed right now. |
| 6 SenderBlocked | This gift can't be claimed right now. |
| 7 ReceiverBlocked | This wallet isn't allowed to hold this stock. |
| 8 ExecutorBlocked | This gift can't be claimed right now. |
| 9 Paused | Transfers for this stock are paused. Try again later. |
| 10 Unverified | We couldn't check this wallet. Try again later. |

The two AdminBlocked rows are the only place the UI needs a second read: whether the current wallet is on the app blocklist. `blockedAddresses(address)` is public, so the frontend reads it. Nothing is guessed.

The sender sees the plain sentence for a refused gift using the Claim table, because a refusal is recorded at claim time and the roles are the claim roles. The precise code is still in `GiftRefused`, so a judge reading the event log sees exactly which check said no.

**Status to badge map:**

| Contract status | Badge |
| - | - |
| Pending | Waiting |
| Claimed | Claimed |
| Refused | Refused |
| Refunded | Returned |
| Cancelled | Cancelled |

A Pending gift past its expiry date shows the gray "Expired" badge. That is derived from the date, not read from the contract.

### Screen 1: Home

**Purpose:** Main dashboard. Shows wallet connection, balances, incoming gifts, sent gifts.

**Layout:**
- Top bar: Logo left, wallet address center (truncated), disconnect button right. No network badge and no issuer notice. RainbowKit names the network.
- Section 1: "Your Stocks" - grid of balance cards
- Section 2: "Incoming Gifts" - list of gifts waiting to be claimed
- Section 3: "Sent Gifts" - list of gifts sent by user with status
- Footer: "Demo stocks. Not real shares." Inter regular, 12px, gray #888, centered, under all content. On every screen. See the disclosure note in the plain language rule above.

**Components:**

**Top bar:**
- Logo: Text "STOCKS MAXXING" in Inter bold, 24px, black
- Wallet address: Monospace font, 14px, truncated to 0x1234...5678
- Disconnect button: Text "Disconnect", 14px, red, no border

**Balance card (one per stock token):**
- Container: White background, 4px black border, shadow 4px 4px 0px black
- Cartoon image: 80x80px, top center
- Token symbol: Inter bold, 18px, black, centered
- Amount: Inter regular, 16px, black, centered
- "Send" button: Full width, red background, white text, 4px black border, shadow

**Incoming gift card (one per pending gift):**
- Container: Light gray background (#F5F5F5), 4px black border, shadow
- Cartoon image: 60x60px, left
- Sender address: Monospace, 12px, gray, truncated
- Message: Inter italic, 14px, black, max 2 lines with ellipsis
- Unlock date: Inter regular, 12px, gray, format "Unlocks Nov 20, 2026"
- Expiry date: Inter regular, 12px, gray, format "Expires Dec 20, 2026"
- Claim button: Black background, white text, 4px black border, shadow. Enabled only when canClaim returns true. Disabled before unlock, at or after expiry, or when the gate refuses. The sentence for the returned code is shown under the button, from the Claim table in section 5.

**Sent gift card (one per sent gift):**
- Container: White background, 4px black border, shadow
- Cartoon image: 60x60px, left
- Recipient address: Monospace, 12px, gray, truncated
- Amount: Inter bold, 14px, black
- Status badge: Small pill, uppercase, 10px. Labels come from the status to badge map in section 5, not from the contract enum.
  - Waiting (contract status Pending): Gold background, black text
  - Claimed: Green background, white text
  - Refused: Red background, white text
  - Expired (derived from the date, not a contract status): Gray background, white text
  - Returned (contract status Refunded): Black background, white text
  - Cancelled: Gray background, white text
- Action button:
  - Refund when status is Refused, or when status is Pending and the expiry date has passed
  - Cancel when status is Pending and the unlock date has not passed
  - No action otherwise

**Empty states:**
- No wallet connected: "Connect your wallet to start." Large centered button.
- No balances: "You have no stocks yet."
- No incoming gifts: "No gifts waiting for you."
- No sent gifts: "You haven't sent any gifts yet."

**Loading states:**
- Wallet connecting: Spinner in top bar
- Balances loading: Skeleton cards with gray pulse animation
- Gifts loading: Skeleton list items

**Error states:**
- Wallet connection failed: Red toast at bottom: "Unable to connect wallet. Try again."
- Balance fetch failed: Red text in balance section: "Unable to load balances."
- Gift fetch failed: Red text in gift section: "Unable to load gifts."

### Screen 2: Send Gift

**Purpose:** Form to create a new gift.

**Layout:**
- Top bar: Same as Home, plus back arrow left
- Form container: Max width 600px, centered
- Form fields stacked vertically
- Footer: "Demo stocks. Not real shares." Same style and placement as Home.

**Components:**

**Back button:**
- Arrow icon, 24px, black, left of top bar

**Form container:**
- White background, 4px black border, shadow 4px 4px 0px black
- Padding 32px

**Stock token selector:**
- Label: "Choose a stock", Inter medium, 12px, uppercase, gray
- Dropdown: Shows user's balances. Each option: cartoon image 24x24, symbol, amount
- Selected state: Shows cartoon image 60x60, symbol, amount below dropdown

**Recipient address input:**
- Label: "Recipient", Inter medium, 12px, uppercase, gray
- Input: Full width, 4px black border, padding 12px, monospace font, 14px
- Placeholder: "0x..."
- Focus state: Border color changes to red
- Error state: Border color red, error text below: "Invalid wallet address"

**Message textarea:**
- Label: "Message (optional)", Inter medium, 12px, uppercase, gray
- Textarea: Full width, 4px black border, padding 12px, Inter regular, 14px, 3 rows
- Placeholder: "Add a personal message..."
- Counter: Bottom right, 12px, gray, format "0/280 bytes"
- Max length: 280 bytes, counted as UTF-8
- Rendering rule: display the message as text. Never use dangerouslySetInnerHTML.

**Unlock date picker:**
- Checkbox: "Unlock immediately", unchecked by default. When checked, the date input is disabled and the app sends 0.
- Label: "Unlock Date", Inter medium, 12px, uppercase, gray
- Input type="date": Full width, 4px black border, padding 12px
- Default value: 7 days from today
- Min value: Today
- Helper text: "The earliest date the recipient can claim. Leave the box checked to let them claim now."

**Expiry date picker:**
- Label: "Expiry Date", Inter medium, 12px, uppercase, gray
- Input type="date": Full width, 4px black border, padding 12px
- Default value: 30 days after the unlock date, or 30 days from today when unlock is immediate
- Min value: The day after the unlock date, or tomorrow when unlock is immediate
- Helper text: "If it isn't claimed by this date, you get your stocks back."
- Error state: "Expiry date must be after unlock date"

**Custody note:**
- Panel above the Send button, light gray background, 4px black border
- Text: "Your stocks leave your wallet when you send. They stay in the gift until it is claimed. You can cancel any time before the unlock date, unless you chose immediate unlock. If the gift can't be claimed or it expires, you get your stocks back."

**Send button:**
- Full width, red background, white text, Inter bold, 16px, uppercase
- 4px black border, shadow 4px 4px 0px black
- Hover: Shadow 2px 2px 0px black
- Active: Shadow 0px 0px 0px black
- Disabled state: Gray background, gray text, no shadow, cursor not-allowed

**Loading state:**
- Button text changes to "Sending..."
- Spinner icon left of text
- Button disabled

**Success state:**
- Green toast at bottom: "Gift sent! Recipient can claim between [unlock date] and [expiry date]."
- Auto-redirect to Home after 2 seconds

**Error states:**
- Invalid recipient: Red border on input, error text below
- Insufficient balance: Red toast: "You do not have enough [symbol]."
- Gate refusal: decoded from `TransferNotAllowed(uint8)` with the Send table in section 5. For example code 2 shows "You can't send this stock right now." and code 3 shows "This stock can't be sent right now." Never a raw code, never a generic retry.
- Transaction failed for any other reason: Red toast: "Gift could not be sent. Try again."
- User rejected transaction: Gray toast: "Cancelled."

### Screen 3: Inbox

**Purpose:** Dedicated view of incoming gifts. Same as Home's "Incoming Gifts" section but full screen.

**Layout:**
- Top bar: Same as Home
- Title: "Inbox", Inter bold, 24px, black, left aligned
- List of gift cards, vertical stack
- Footer: "Demo stocks. Not real shares." Same style and placement as Home.

**Components:**
Same as Home's incoming gift cards.

**Empty state:**
- Centered text: "No gifts waiting for you.", Inter regular, 16px, gray
- Cartoon illustration: Empty inbox icon, 120x120px, gray

**Loading state:**
- Skeleton list items with gray pulse animation

**Error state:**
- Red text centered: "Unable to load gifts. Try again."

### Screen 4: Claim (Modal or Inline)

**Purpose:** Confirmation and result of claiming a gift.

**Layout:**
- Modal overlay: Black background, 50% opacity
- Modal container: White background, 4px black border, shadow, max width 400px, centered
- Footer inside the modal, under the body: "Demo stocks. Not real shares." Inter regular, 12px, gray #888, centered.

**Components:**

**Modal header:**
- Title: "Claim Gift", Inter bold, 20px, black
- Close button: X icon, 24px, black, top right

**Modal body:**
- Cartoon image: 120x120px, centered
- Token symbol: Inter bold, 24px, black, centered
- Amount: Inter regular, 18px, black, centered
- Sender address: Monospace, 12px, gray, centered, truncated
- Message: Inter italic, 14px, black, centered, max 3 lines
- Unlock date: Inter regular, 12px, gray, centered, format "Unlocks Nov 20, 2026"
- Expiry date: Inter regular, 12px, gray, centered, format "Expires Dec 20, 2026"
- Custody note: "These stocks are held in the gift until you claim them. You can claim between the unlock and expiry dates. If you can't receive them, they go back to the sender."

**Claim button:**
- Full width, black background, white text, Inter bold, 16px, uppercase
- 4px black border, shadow
- Text: "Claim Gift"
- Disabled with the sentence for the returned code when canClaim returns non-zero

**Loading state:**
- Button text: "Claiming..."
- Spinner icon

**Success state:**
- Green checkmark icon, 60x60px, centered
- Text: "Claimed!", Inter bold, 20px, green, centered
- Text: "[amount] [symbol] added to your balance", Inter regular, 14px, black, centered
- Auto-close after 2 seconds

**Refusal state:**
- Red X icon, 60x60px, centered
- Text: "Cannot Claim", Inter bold, 20px, red, centered
- Text: the plain sentence for the returned code from the Claim table in section 5, Inter regular, 14px, black, centered. For example "This wallet isn't allowed to hold this stock." or "Transfers for this stock are paused. Try again later." The code stays in the event log. It is never shown raw, and it is never turned into a sentence by the contract.
- Text: "The person who sent this can get their stocks back.", Inter regular, 12px, gray, centered
- Close button: "OK", black background, white text

**Error state:**
- This is only for a hard revert. A refused claim is not an error.
- Reads the gift after the failed call and shows one specific sentence:
  - Already Claimed: "This gift was already claimed."
  - Returned: "This gift was returned to the sender."
  - Cancelled: "This gift was cancelled."
  - Still Pending but the call reverted: "This gift can't be claimed right now. Try again later." The gift stays Pending and the sender can still refund after expiry.
  - Unknown: "That didn't go through. Try again."
- Button re-enabled only when the gift is still claimable. Otherwise the modal closes.

---

## 6. DESIGN SYSTEM

Direction: "gift shop" cartoon, v5. APPROVED AND LOCKED by the user 14 Nov 2026. Mockup of record: `02-ui/mockup-home-v5.html`. This supersedes every earlier direction: v1 neo-brutalism, v2 paper brutalism, the v3 candidates and the v4 derivative pass. The chrome is a flat vector cartoon stage: no paper-craft texture, no photographic material, no gradient except the awning scallop. Phase 5 artwork lands inside the round medallions and becomes the loudest thing on screen.

### Concept

A small toy gift shop. Apricot field, teal shop awning, round character medallions, toy-key buttons that press straight down, tilted sticker badges for status, a few fixed confetti marks in the sign area. Everything is flat fill with ink outlines. Irregularity is deliberate and fixed-value (tilts, staggers), never random per render.

### Colors

All colors live as tokens in `:root`. Nothing else is allowed.

- field: #fcd9b8 (apricot page background)
- surface: #fffaf3 (warm white for cards, modals, toasts)
- ink: #33221d (cocoa; outlines, text, edges; never pure black)
- ink-soft: #7a5c4d (meta text, hints)
- teal: #0a6e68 (the shop colour: primary actions, awning, claimed, kickers)
- amber: #ffb703 (waiting, highlight fills)
- cherry: #e4572e (graphics only: underlines, confetti; never a text colour or a fill behind small text)
- cherry-dark: #c9401f (refused fill, carries surface text)

Measured pairs: ink on field 11.4:1; ink-soft on field 4.55:1; ink-soft on surface 5.8:1; surface on teal 5.8:1; ink on amber 8.7:1; surface on cherry-dark 4.7:1; teal kicker on field 4.6:1. Floor is 4.5:1 for body text and 3:1 for graphics. Disabled controls are exempt but keep their shape.

Status colors, as tilted sticker badges: waiting amber with ink text; claimed teal with surface text; refused cherry-dark with surface text; returned and cancelled are surface with ink text and ink outline. Expired is not a status: it is a date-derived note in ink-soft.

### Typography

Two families, both rounded and friendly. The hard gate is three fonts maximum; we use two.

- Display: Fredoka (Google Fonts), weights 500, 600, 700. Headings, wordmark, buttons, badges, medallion letters.
- Body: Nunito (Google Fonts), weights 400, 700, 800. Everything else, including addresses. Addresses are body bold, not monospace: the cartoon voice wins over the terminal voice.

Sizes: wordmark 38px Fredoka 700; section title 30px Fredoka 700, line-height 1.15; kicker 13px Nunito 800 teal lowercase, stacked above the title, never beside it ("aisle 01"); gift message 16px Nunito 700; prose 16px Nunito 400; meta 13px Nunito 700 ink-soft; button 16px Fredoka 600; badge 14px Fredoka 600 lowercase; footer disclosure 13px Nunito 700 ink-soft centered.

Rules: no italic headers; no uppercase display text, the voice is lowercase and title case; wide letter-spacing only on short uppercase labels, of which we currently have none; every heading and every address carries overflow-wrap anywhere.

### Borders, edges, radii

- Outline: 3px solid ink on cards, medallions, buttons, wallet chip; 2px solid ink on badges, where 3px is too heavy at small size.
- Radius: 22px cards; 14px buttons, wallet chip, badges; 50% medallions and confetti dots; 3 to 4px on the rotated square sparks.
- Edge, our shadow voice: hard bottom edge only, no blur, no diagonal. Cards 0 5px 0 ink; buttons at rest 0 4px 0 ink; badges and wallet chip 0 3px 0 ink. Button hover 0 2px 0 with translateY(2px); active 0 0 0 with translateY(4px). The key presses straight down like a toy key.
- No colored side-stripe borders anywhere.

### Motifs, fixed and never animated

- Awning: one full-bleed teal bar, 10px solid plus a scalloped bottom edge on a 32px repeat, under the header only.
- Medallion: ink-outlined circle, 84px on stock tiles, 60px on gift rows, fills rotating through amber, teal, field and ink. This is the slot Phase 5 character art fills.
- Confetti: exactly four marks in the header sign area (amber dot, teal ring, cherry rotated square, teal dot) plus one cherry rotated square after the wordmark. Fixed positions, aria-hidden, hidden below 600px.
- Tilts: fixed values only, assigned by position: cards -0.6, 0.5, -0.4, 0.7 degrees; badges -2, 1.5, -1.5 degrees by status. Never random.
- No texture of any kind: no paper, tape, stamps, grain or photographic material. Flat fills only.

### Spacing

4px base scale: 4, 8, 12, 16, 24, 32, 48, 64. Between sections 48; between cards 24 and 16; card padding 16; button padding 8 vertical 16 horizontal; modal padding 32.

### Components

- Button, the toy key: Fredoka 600 16px, radius 14, 3px ink outline, 4px bottom edge. Primary teal fill with surface text; plain surface fill with ink text; disabled field fill, ink-soft text, no edge, opacity 0.55, cursor not-allowed. Labels never wrap.
- Stock tile: surface, 3px outline, radius 22, 5px edge, centered medallion, symbol, amount, full-width key.
- Gift row: surface, 3px outline, radius 22, 5px edge, flex row of medallion, main block (address, message, meta) and side block (badge and/or key, code note). Stacks below 600px.
- Badge, the status sticker: Fredoka 600 14px lowercase, 2px outline, radius 14, 3px edge, fixed tilt per status.
- Wallet chip: surface, 3px outline, radius 14, 3px edge, address plus Disconnect; Disconnect is ink text with a 2px cherry underline.
- Input, Send Gift screen: surface, 3px ink outline, radius 14, padding 12, Nunito 16. Focus: 3px ink outline offset 2. Error: cherry-dark outline with cherry-dark helper text below.
- Toast: fixed bottom center, surface, 3px outline, radius 14, 5px edge, Nunito 700 14px ink text, padding 12 20, auto-dismiss 3s, type shown by one small dot in teal, amber or cherry-dark before the text.
- Modal, Claim: overlay ink at 50 percent; container surface, 3px outline, radius 22, 5px edge, max width 440px, padding 32; close is a plain key top right.
- Footer disclosure on every screen: "Demo stocks. Not real shares." 13px Nunito 700 ink-soft, centered, under the content.

### Focus, motion, honesty

- Focus-visible: 3px solid ink outline, offset 2px, on every interactive element.
- Motion: the button press transition only, 100ms, removed under prefers-reduced-motion. No other chrome animation. Phase 5 may add one character moment per screen, also reduced-motion aware.
- Honesty gates: no pure #000 or #fff; every color from :root; accent fills stay a small share of any screen; kickers stack above titles; grid tracks use minmax(0,1fr).

### QA gates on every design handoff

1. impeccable detector over the UI directory: zero anti-patterns. Two advisories are waived in writing: hard bottom-edge shadows are the toy-key direction, and the awning repeat-gradient is the shop motif.
2. Manual 58-gate slop test: every applicable gate answers no.
3. Playwright screenshot at 1280x900 full page, inspected by the builder before the user sees it.
4. The user's eyes decide. The tools gate broken and generic; only the user gates derivative.

### Responsive Breakpoints

- Above 900px: five stock columns, tracks 1.12fr, 1fr, 1fr, 1fr, 1.08fr, all through minmax(0,1fr).
- 601 to 900px: three columns.
- 600px and below: two columns; gift rows stack; confetti hidden; wordmark 30px; topbar centered.
- No hamburger navigation. The app is four screens reached through actions, not through nav chrome.

---

## 7. TECH STACK

### Smart Contracts
- **Language:** Solidity 0.8.20
- **Framework:** Hardhat
- **Network:** Base Sepolia (chain 84532) for deployment and demo. Local Hardhat network for development. This build does not use mainnet.
- **RPC:** https://sepolia.base.org (Sepolia), http://127.0.0.1:8545 (local)
- **Explorer:** https://sepolia.basescan.org

### Test token strategy

No stock tokens exist on Base Sepolia. We deploy five ERC-20 test tokens there with the same symbols, 8 decimals and the B20 policy surface:
- policyId(bytes32) returns a policy id per scope.
- isPaused(uint8) returns the pause state.
- uiMultiplier() returns the display multiplier, defaulting to 1e18. On Sepolia, set at least one token to a non-1 multiplier, because NVDAc on mainnet is currently 1.00053793957637e18 and the frontend must be proven to read the multiplier rather than assume it.
- Transfers enforce the three policy scopes and revert on a blocked transfer, like a B20.

Each token points at policies created in the real Sepolia PolicyRegistry. The escrow and the gate do not know the token is ours. They read the same surface and ask the same registry.

We are the issuer of the test tokens. We disclose that in the demo, the README and the submission. The product UI carries one line, "Demo stocks. Not real shares.", on every screen. That line names no machinery, and it exists because the public link shows these as holdings and a visitor cannot work that out alone. The testnet badge and the issuer notice stay removed. We never claim Coinbase blocked anyone.

This is the one substitution in the build. Everything else, including every eligibility decision, is real. See `04-tokens/testnet-vs-mainnet.md`.

### Frontend
- **Language:** JavaScript (ES6+)
- **Framework:** React 18
- **Meta-framework:** Next.js 14 (App Router)
- **Styling:** CSS Modules or Tailwind CSS (choose one, not both)
- **Web3 library:** viem 2.x
- **Wallet connection:** RainbowKit 2.x
- **State management:** React Context API (no Redux needed for this scope)
- **Hosting:** Vercel

### Development Tools
- **Package manager:** npm
- **Linter:** ESLint with Next.js config
- **Formatter:** Prettier
- **Git:** GitHub repository
- **Environment variables:** .env.local file (never committed to git)

### Why this stack
- **Solidity:** Standard for EVM chains like Base. Most examples and tools exist.
- **Hardhat:** Standard Solidity development framework. Easy testing and deployment.
- **Next.js:** Handles routing, server rendering, and Vercel deployment cleanly.
- **React:** Industry standard for dynamic UIs. Re-renders from state, which we refresh after each write rather than from a log subscription.
- **viem:** Modern, lightweight, TypeScript-first library for EVM chains. Faster than ethers.js.
- **RainbowKit:** Handles wallet connection UI, chain switching, and provider management. Saves weeks of work.
- **Vercel:** Required by user. Next.js deploys cleanly. Free tier sufficient for hackathon.
- **npm:** Default package manager. All examples use it.

---

## 8. BUILD PHASES (DETAILED)

### Phase 1: Foundation (Days 1-4)

**Step 1.1: Set up project folder**
- Create root folder: stocksmaxxing-build/
- Create subfolders: contracts/, frontend/, test/, scripts/
- Initialize git repository
- Create .gitignore file

**Step 1.2: Set up Hardhat**
- npm init -y in contracts/
- npm install --save-dev hardhat
- npx hardhat init (choose JavaScript project)
- Install dependencies: @nomicfoundation/hardhat-toolbox, @openzeppelin/contracts

**Step 1.3: Write the interfaces**
- Create contracts/interfaces/IB20Policy.sol with policyId(bytes32) and isPaused(uint8)
- Create contracts/interfaces/IPolicyRegistry.sol with isAuthorized(uint64,address)
- Create contracts/interfaces/IERC20Metadata.sol with decimals, symbol and uiMultiplier
- policyId, not policyID. The selector is 0xdb3de624.
- Confirm against Base's `B20Constants.sol` that `TRANSFER` is pause feature 0 at build time. Do not trust this line if the source says otherwise. One read, one line, in Phase 1.

**Step 1.4: Skip the local IERC20 interface**
- Do not create contracts/interfaces/IERC20.sol
- Import OpenZeppelin's IERC20 and SafeERC20 in GiftEscrow instead
- A duplicate local IERC20 would collide with the OpenZeppelin import

**Step 1.4b: Write the test token contract (testnet only)**
- Create contracts/test/TestStockToken.sol
- One contract, deployed five times with different symbols. Do not write five copies.
- Follow the full fidelity spec in section 4, "Test fixture: TestStockToken.sol". That subsection is the source of truth, not this summary.
- It enforces the three scopes and the transfer pause at transfer time, the way a B20 does, and reads the registry passed to its constructor
- Mint and policy setters restricted to the deployer
- This contract is a test fixture, not part of the mainnet product
- Create contracts/test/StricterTestToken.sol and contracts/test/FrozenTestToken.sol for the two bounded-failure tests

**Step 1.4c: Write a local mock registry (test fixture only)**
- Create contracts/test/MockPolicyRegistry.sol with isAuthorized(uint64,address)
- It answers from a simple mapping so the gate and escrow can be tested on a plain Hardhat chain
- Add a helper to flip an answer between two calls, so the canClaim-true-then-claim-refused race can be tested
- It is never deployed to Base Sepolia. Sepolia uses the real registry at 0x8453000000000000000000000000000000000002.

**Step 1.5: Write EligibilityGate.sol**
- Create contracts/EligibilityGate.sol
- Implement all functions from Section 4
- Define the `Refusal` enum here. It is the canonical set of codes. The escrow only stores and passes them through.
- `checkTransfer` returns `(bool allowed, uint8 code)`. It never returns a string. No sentence lives in either contract.
- Constructor requires a non-zero registry address
- Add NatSpec comments for every function

**Step 1.6: Write GiftEscrow.sol**
- Create contracts/GiftEscrow.sol
- Implement all functions from Section 4
- Use OpenZeppelin SafeERC20 for transfer and transferFrom, so a token that returns false cannot silently fail
- Use OpenZeppelin ReentrancyGuard on createGift, claimGift, refundGift and cancelGift
- Declare `error TransferNotAllowed(uint8 code)` and revert with it when the gate refuses on create
- `canClaim` returns `(bool allowed, uint8 code)` using the `ClaimCode` enum, with explicit values, not arithmetic offsets
- Store `refusalReason` on the gift when a claim is refused, so the sender sees the right sentence later
- Constructor requires a non-zero gate address. `eligibilityGate` is `immutable`.
- Add NatSpec comments for every function

**Step 1.7: Compile contracts**
- npx hardhat compile
- Fix any syntax errors
- Ensure both contracts compile successfully

**Step 1.8: Write unit tests**
- Create test/EligibilityGate.test.js
- Create test/GiftEscrow.test.js
- Test every function: create, claim, refuse, refund, expire, cancel
- Test the three scopes: sender, receiver, executor
- Test the pause flag and the fail-closed path
- Test that `checkTransfer` returns `(bool, uint8)` and never a string, so a sentence cannot creep back into the contract
- Test that the same gate code maps to the right sentence per screen: code 2 on Send says "You can't send this stock right now." and code 6 on Claim says "This gift can't be claimed right now." NOTE 14 Nov 2026: the sentence-level half of this test needs the frontend decode tables and runs in Phase 3. Phase 1 tests the contract-side half: the right numeric code reaches the right screen, TransferNotAllowed carries the gate code on create, and refusalReason and GiftRefused carry the mapped ClaimCode on claim.
- Test edge cases: zero address, insufficient balance, wrong sender, already claimed, claim before unlock, claim after expiry, cancel after unlock
- Run tests: npx hardhat test
- All tests must pass

**Deliverable:** Two product contracts plus test fixtures, all compiling with passing unit tests.

### Phase 2: Core Mechanics (Days 5-6)

**Step 2.1: Deploy to local Hardhat network**
- npx hardhat node (start local blockchain)
- Create scripts/deploy.js
- Deploy MockPolicyRegistry first, get address (local only, never Sepolia)
- Deploy EligibilityGate with the mock registry address
- Deploy GiftEscrow with the EligibilityGate address
- Deploy one test token with the mock registry address and policy ids that exist in the mock
- Log all addresses

**Step 2.2: Test full flow on local network**
- Create test script: scripts/test-flow.js
- Mint test ERC-20 tokens to sender wallet
- Sender approves GiftEscrow to spend tokens
- Sender creates gift
- Recipient claims gift (success case)
- Sender creates another gift
- Admin blocks recipient address
- Recipient tries to claim (refusal case)
- Sender refunds
- Verify all token balances correct

**Step 2.3: Test expiry and cancel flows**
- Create a gift with unlock 1 day from now and expiry 2 days from now
- Fast-forward local time past expiry
- Sender refunds the still-Pending gift in one transaction
- Verify status becomes Refunded and the tokens return
- Create another gift, cancel before unlock, verify tokens return and status is Cancelled
- Confirm cancel reverts after unlock
- Confirm a refund of a Pending gift before expiry reverts

**Deliverable:** Full flow working on local network. All edge cases tested.

### Phase 3: UI (Days 7-13)

**Step 3.1: Set up Next.js project** (rewritten 14 Nov 2026 to the stack as built; supersedes the create-new-app version)
- The `frontend/` folder was verified as a clean stock create-next-app scaffold (JavaScript, App Router, no TypeScript) before any build, per the adopted resolution of open question 7. We build into it in place and commit it from Phase 3 on.
- Next.js 14 App Router, React 18, JavaScript. Package manager npm.
- `npm install viem@2 wagmi@2 @rainbow-me/rainbowkit@2 @tanstack/react-query`, pinned to those majors.
- Tailwind v4, CSS-first: `@tailwindcss/postcss` and `postcss` in devDependencies, `@import "tailwindcss"` at the top of `app/globals.css`. There is no tailwind.config file; v4 reads tokens from CSS.
- shadcn CLI run with `-b radix`; `components.json` carries `"tsx": false` and style `radix-nova`. shadcn and Radix are accessible plumbing only (dialog, focus states) and every component is re-themed with our tokens so nothing ships looking default.
- Configure RainbowKit in `components/Providers.jsx` with Base Sepolia plus the local Hardhat chain (31337) for development.
- Environment variables: the five `NEXT_PUBLIC_TOKEN_*` addresses and the two contract addresses come from the deploy or seed script into `frontend/.env.local` (gitignored). `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` is a Phase 4 item the user creates in the WalletConnect dashboard.
- `next.config.mjs` stubs the optional `@x402` import scope (`config.resolve.alias["@x402"] = false`), because RainbowKit's Base Account connector imports x402 payment modules optionally and we never use x402 payments.
- Fonts are Fredoka (display) and Nunito (body), loaded with a runtime Google Fonts `<link>` plus preconnects in `app/layout.js`. next/font's build-time fetch is not used: it failed on this machine's flaky network and broke dev compiles.

**Step 3.2: Set up design system** (rewritten 14 Nov 2026 to the locked v5 spec; supersedes the Inter and neo-brutalism version)
- Define the v5 tokens as CSS variables in `app/globals.css`: field #fcd9b8, surface #fffaf3, ink #33221d, ink-soft #7a5c4d, teal #0a6e68, amber #ffb703, cherry #e4572e (graphics only), cherry-dark #c9401f (refused fills). Spacing, radii and type sizes on the shop scale in the same file.
- Build the shop classes: the scalloped teal awning (solid colour cut by an inline SVG mask repeat, never a CSS gradient), toy-key buttons with a hard bottom edge that press straight down, round medallions as the Phase 5 character slots, tilted sticker badges, the four fixed confetti marks in the header, and lowercase "aisle NN" kickers stacked above section titles. No texture anywhere.
- Create `components/DisclosureFooter.jsx` rendering "Demo stocks. Not real shares." It is placed in the root layout so it appears on every screen, including inside the Claim modal. One component, one string, one place to change.
- Create the shared shop components: `components/TopBar.jsx` (shop sign, confetti, wallet chip or connect button), `components/StockTile.jsx`, `components/GiftRow.jsx`. Re-theme the shadcn Button into the two toy-key variants, `default` (teal) and `plain`.
- Keep the detector waivers written as a stamp comment at the top of `globals.css`: the toy-key hard bottom edge is the approved direction, the fixed confetti is the shop-sign motif, and the toy-key press pairs transform with shadow as one physical metaphor.

**Step 3.3: Build Home screen**
- Create app/page.jsx
- Implement top bar with wallet connection
- Implement balance cards grid
- Implement incoming gifts list
- Implement sent gifts list
- Add empty states, loading states, error states
- Connect to GiftEscrow contract using viem
- Read balances using viem
- Load gift lists from getGiftsBySender and getGiftsByRecipient, then multicall getGift for each id. Do not build lists from event logs: the public Sepolia RPC caps eth_getLogs at a 200-block range, which is about six minutes of history per request.
- Refetch the lists after each successful write, and after a wallet change. A watched event is not needed and is not reliable on this RPC.

**Step 3.4: Build Send Gift screen**
- Create app/send/page.jsx
- Implement form with all fields from Section 5
- Add client-side validation
- Connect to GiftEscrow.createGift function
- Handle transaction states: loading, success, error
- Add success toast and redirect

**Step 3.5: Build Inbox screen**
- Create app/inbox/page.jsx
- Implement gift list
- Call GiftEscrow.canClaim(giftId) for each gift and enable Claim only when it returns true
- Show the sentence for the returned code when canClaim returns false
- Connect to GiftEscrow.claimGift function
- Show success or refusal modal

**Step 3.6: Build Claim modal**
- Create components/ClaimModal.jsx
- Implement all states from Section 5
- Show who holds the tokens before acceptance
- Connect to GiftEscrow.claimGift
- Handle transaction receipt
- Show success or refusal UI

**Step 3.7: Add refund and cancel functionality**
- In Home screen, add a refund button for refused gifts, expired gifts, and pending gifts past expiry
- Add a cancel button for pending gifts before unlock
- Connect to GiftEscrow.refundGift and GiftEscrow.cancelGift
- Handle transaction states
- Show success toast

**Step 3.8: Add cartoon image mapping**
- Create lib/tokenImages.js
- Map each stock token address to image path
- Use placeholder images for now (colored squares with token symbol)
- Update all screens to use cartoon images

**Step 3.9: Test UI on local network**
- Run Hardhat node
- Deploy contracts locally
- Update frontend .env.local with local contract addresses
- Run npm run dev
- Test full flow in browser: connect wallet, send gift, claim gift, refund gift
- Fix all bugs

**Deliverable:** Working UI connected to local contracts. Full flow testable in browser.

### Phase 4: Test on Base Sepolia (Days 14-16)

REVISED 13 Nov 2026. This phase used to target Base mainnet. The user has ruled out mainnet, so it now targets Base Sepolia. No stock tokens exist on Sepolia, so we deploy our own five test tokens there. They implement the B20 policy surface and point at real policies in the real Sepolia PolicyRegistry. The escrow and the gate are the same code. The only substitution is the issuer. Full reasoning in `04-tokens/testnet-vs-mainnet.md`.

**Step 4.1: Fund the wallets**
- Admin/deployer and two test wallets need Sepolia ETH for gas
- Use a Base Sepolia faucet. No purchase, no mainnet gas.
- No real tokens are bought. The test tokens are minted by the deploy script.

**Step 4.2: Create the policy in the real Sepolia registry**
- Registry: 0x8453000000000000000000000000000000000002
- Create one BLOCKLIST policy for CRWVc's receiver scope with the demo recipient already on it: `createPolicyWithAccounts(admin, 0, [demoRecipient])`. The selector is `0xa2d3044f`.
- Policy type 0 is BLOCKLIST, 1 is ALLOWLIST, 2 is UNION, 3 is INTERSECT. Confirmed in Base's `IPolicyRegistry.sol`. Use type 0. Calling `updateBlocklist` on an ALLOWLIST policy reverts with `IncompatiblePolicyType` `0xf1011ef5`.
- Record the returned policy id. Do not assume 5 or any small number. The id encodes the type in the top byte and a counter in the low byte.

**Four hard gates. Do not deploy a token until all four pass. These are assertions in the deploy script, not manual confirmations.**

Measured 14 Nov 2026: `isAuthorized` returns true for ids that do not exist, because an unknown id that decodes to BLOCKLIST is an empty set and an empty blocklist blocks nobody. Ids 1, 5, 999, 123456789 and 4294967295 all returned true while `policyExists` returned false for four of them. A wrong id therefore fails open and fails silently. The refusal demo would become a success demo and nothing would warn us.

1. `policyExists(id)` is true. Selector `0x330f5637`. If this is false the id is wrong and every later check is meaningless.
2. `isAuthorized(id, demoRecipient)` is **false**. Selector `0x55a1179e`. As of 14 Nov 2026 we have never observed this registry return false for anything. This read is the entire refusal demo. If it returns true, stop, the policy is wrong.
3. `isAuthorized(id, someOtherAccount)` is true. This proves a working BLOCKLIST with one member, not a policy that refuses everybody.
4. `policyAdmin(id)` is the admin wallet. Selector `0x09dd0a47`. Needed so the demo can add or remove a member live.

- The other four tokens use policy 0, the always-allow sentinel. Re-read `isAuthorized(0, anyAddress)` and confirm true immediately before deployment. Verified on 13 Nov and again on 14 Nov 2026, and Base documents policy 0 as ALWAYS_ALLOW, so this is a pre-flight check rather than an open question. If it ever returned false, every non-CRWVc gift would fail at create.

**Step 4.3: Deploy the test tokens**
- Deploy NVDAc, MSTRc, AAPLc, TSLAc, CRWVc with 8 decimals.
- Pass the real registry `0x8453000000000000000000000000000000000002` to each constructor. This is what makes the eligibility decisions real on Sepolia.
- Set each token's sender and executor policy to 0.
- Set CRWVc's receiver policy to the blocklist id, only after the four gates in Step 4.2 passed.
- After setting it, read `policyId(TRANSFER_RECEIVER_POLICY)` back from CRWVc and assert it equals the recorded id. A silent setter failure would reproduce the fail-open case above.
- Read `isPaused(0)` on each token and assert false.
- Mint a demo balance to the sender wallet.
- Read `uiMultiplier()` on each token and record it. Do not assume 1e18. NVDAc on mainnet currently returns 1.00053793957637e18, measured 14 Nov 2026. Set at least one Sepolia test token to a non-1 multiplier with `setUiMultiplier` and confirm the frontend's share-to-raw conversion produces the correct raw amount for it, so the conversion is proven against a real non-1 value before the demo.

**Step 4.4: Deploy the product contracts**
- Deploy EligibilityGate with the registry address.
- Deploy GiftEscrow with the gate address.
- Verify both on Sepolia Basescan.

**Step 4.5: Update frontend for Sepolia**
- Update .env.local with the Sepolia addresses.
- Update RainbowKit config to Base Sepolia.
- Deploy the frontend to Vercel.
- Set the environment variables in the Vercel dashboard.

**Step 4.6: Test the full flow on Sepolia**
- Connect wallet on the deployed site.
- Send a gift of test NVDAc to the second wallet.
- Claim it. Confirm the balance moves.
- Send a gift of test CRWVc to the blocked recipient.
- Confirm canClaim returns the ReceiverBlocked code.
- Claim anyway. Confirm status becomes Refused, GiftRefused fires, and the transaction succeeds.
- Refund. Confirm the tokens return.
- Create a gift with a short expiry, wait, refund a Pending gift in one transaction.
- Create a gift, cancel before unlock, confirm the tokens return.
- Verify every transaction on Sepolia Basescan.

**Step 4.7: Fix bugs**
- Document all issues found in the decision log.
- Fix contracts if needed (redeploy).
- Fix frontend if needed (redeploy to Vercel).
- Retest until everything works.

**Deliverable:** Working dApp on Base Sepolia with five test tokens and real registry policies. All flows tested with real testnet transactions.

### Phase 5: Polish and Submit (Days 17-20)

Buffer: Days 21-22 are reserved for anything that slips. They are not planned work.

**Step 5.1: Add real cartoon artwork**
- Design or commission cartoon characters for NVDAc, MSTRc, AAPLc, TSLAc, CRWVc
- Replace placeholder images in frontend
- Test that images load correctly
- Ensure images are optimized (max 200KB each)

**Step 5.2: Polish UI**
- Review all screens against design system
- Fix spacing, alignment, color inconsistencies
- Test on mobile, tablet, desktop
- Test in Chrome, Firefox, Safari
- Fix responsive issues

**Step 5.3: Add loading and error states**
- Ensure every async operation has loading state
- Ensure every error has user-friendly message
- Test all edge cases: network failure, wallet rejection, contract revert

**Step 5.4: Record demo video**
- Plan the demo sequence: create gift, send gift, claim gift (success), claim gift (refusal), refund
- Bookend rule (section 1): the first frame and the last frame are the gift card itself, cartoon, message, date. The video opens on the card and closes on it.
- Say the substitution out loud within the first 20 seconds: the policy registry is real, the tokens are ours only because no stock tokens exist on Sepolia, and the eligibility decision is the real precompile, never a mock. Never claim Coinbase blocked anyone.
- Record the real UI with Loom or OBS. No scripted or simulated transaction playback.
- Keep video under 3 minutes
- Upload to YouTube or Loom
- Get shareable link

**Step 5.5: Write submission**
- Fill out Base Stocks Maxxing application form
- Include: project name, description, track (Meme and Community Economies), demo video link, GitHub repo link, deployed site link, contract addresses
- Describe what the project does and why it fits the track
- Submit before December 5

**Step 5.6: Final testing**
- Run through full flow one more time
- Verify all transactions on Basescan
- Check that demo video matches live product
- Ensure GitHub repo is public and has README

**Deliverable:** Submitted project with working demo, deployed site, and verified contracts.

---

## 9. SCOPE

### In scope
- GiftEscrow contract
- EligibilityGate contract
- Four frontend screens: Home, Send Gift, Inbox, Claim modal
- Five supported tokens: NVDAc, MSTRc, AAPLc, TSLAc, CRWVc. On Sepolia they are our own test ERC-20 contracts.
- Cartoon images for each token (placeholder until Phase 5)
- Base Sepolia deployment
- Vercel frontend deployment
- Demo video
- Hackathon submission

### Out of scope
- NFT wrapper contracts
- Quest system (parked, not in this build)
- Community feed or social features
- Admin panel UI (admin functions are contract-level only)
- Base mainnet deployment. This build is testnet only.
- Mobile app (web only, responsive design)
- Multiple languages (English only)
- Advanced analytics or dashboards
- Token swapping or trading
- Lending or borrowing
- Index or basket products
- Prediction markets
- AI agents

---

## 10. EDGE CASES AND ERROR HANDLING

### Contract edge cases

**Zero address recipient:**
- createGift reverts with: "Recipient cannot be zero address"

**Zero amount:**
- createGift reverts with: "Amount must be greater than zero"

**Unlock date in past:**
- createGift reverts with: "Unlock date must be now or later"
- 0 is allowed and means unlock immediately

**Unlock set to zero:**
- createGift stores block.timestamp. The gift is claimable immediately.

**Expiry date not after unlock:**
- createGift reverts with: "Expiry date must be after unlock date"

**Insufficient token balance:**
- createGift reverts with standard ERC-20 error: "ERC20: transfer amount exceeds balance"

**Insufficient allowance:**
- createGift reverts with: "ERC20: insufficient allowance"

**Sender, escrow or executor blocked by the token policy on create:**
- createGift reverts with TransferNotAllowed and the gate code, for example 2 for a blocked sender
- Nothing is locked. No gift is created.

**Policy cannot be read on create:**
- createGift reverts with TransferNotAllowed and code 6, Unverified
- Fail closed. Nothing is locked.

**Claim before unlock date:**
- claimGift reverts with: "Gift is not yet unlocked"

**Claim at or after expiry date:**
- claimGift reverts with: "Gift has expired"

**Claim by wrong address:**
- claimGift reverts with: "Only recipient can claim"

**Claim a gift that is not Pending:**
- claimGift reverts with: "Gift is not pending"

**Eligibility fails on claim:**
- claimGift does NOT revert. It sets status Refused, emits GiftRefused with the code, and returns false. The transaction succeeds.
- The sender can then refund.

**Eligibility cannot be read on claim:**
- Same as above. Status Refused, code Unverified, transaction succeeds.

**Refund by wrong address:**
- refundGift reverts with: "Only sender can refund"

**Refund a Pending gift before expiry:**
- refundGift reverts with: "Gift is not refundable yet"

**Refund a Pending gift at or after expiry:**
- Allowed. One transaction. Status becomes Refunded.

**Refund already refunded gift:**
- refundGift reverts with: "Gift already refunded"

**Cancel by wrong address:**
- cancelGift reverts with: "Only sender can cancel"

**Cancel after unlock:**
- cancelGift reverts with: "Gift can no longer be cancelled"

**Cancel a gift that is not Pending:**
- cancelGift reverts with: "Gift is not pending"

**Message too long:**
- createGift reverts with: "Message exceeds 280 bytes"

### Frontend edge cases

**Wallet not connected:**
- All action buttons disabled
- Prompt shown: "Connect your wallet to continue"

**Wrong network:**
- Banner at top: "Wrong network. Switch to Base Sepolia to continue." This is the one place a network name appears, because the user cannot act without it.
- RainbowKit shows network switch button

**Transaction rejected by user:**
- Gray toast: "Cancelled."
- Form remains filled, user can retry

**Transaction fails onchain:**
- Red toast: "That didn't go through. Try again."
- Form remains filled, user can retry
- The technical error goes to the browser console for us, never to the user

**Claim pre-check says no:**
- Claim button stays disabled
- The sentence is picked from the Claim table in section 5 by the code `canClaim` returned: no longer available, not unlocked yet, expired, this wallet isn't allowed to hold this stock, transfers are paused, or we couldn't check this wallet. AdminBlocked adds one read of `blockedAddresses(user)` so the sentence names the user's wallet only when it is really the user's wallet.

**Eligibility changes between pre-check and claim:**
- The claim transaction still succeeds and records the refusal
- The modal shows the sentence for the stored refusal code
- The sender can refund

**Network error:**
- Red toast: "Network error. Check your connection."
- Retry button shown

**Contract not deployed:**
- Red banner: "The app can't connect right now. Try again later."
- All actions disabled

**Token not in supported list:**
- Token does not appear in balance grid
- Cannot be selected in Send Gift dropdown

**Recipient address invalid format:**
- Red border on input
- Error text: "That doesn't look like a wallet address. Check and try again."
- Send button disabled

**Unlock date before today:**
- Date picker prevents selection
- If manually entered, error text: "Unlock date must be now or later"
- "Unlock immediately" checkbox sends 0 and disables the date input

**Expiry date not after unlock:**
- Date picker prevents selection
- If manually entered, error text: "Expiry date must be after unlock date"

**Message exceeds 280 bytes:**
- Textarea prevents typing beyond the byte limit
- Counter counts UTF-8 bytes, not characters, so emoji agree with the contract
- Counter turns red at 280

---

## 11. TESTING PLAN

### Unit tests (Phase 1)

**EligibilityGate tests:**
- checkTransfer returns Allowed when the registry allows the sender, receiver and executor and transfers are not paused
- checkTransfer returns AdminBlocked when the sender, receiver or executor is on the app blocklist, and checks from, then to, then executor in that order
- checkTransfer returns SenderBlocked when the sender policy denies from
- checkTransfer returns ReceiverBlocked when the receiver policy denies to
- checkTransfer returns ExecutorBlocked when the executor policy denies the caller
- checkTransfer returns Paused when isPaused(0) is true
- checkTransfer returns Unverified when policyId reverts
- checkTransfer returns Unverified when the registry isAuthorized call reverts
- checkTransfer returns no string. The ABI return type is (bool, uint8). A test asserts the signature so a stray sentence cannot creep back in.
- checkTransfer reads the policy ids from the token, not from a hardcoded constant
- blockAddress only callable by admin, emits AddressBlocked
- unblockAddress only callable by admin, emits AddressUnblocked
- no whitelist function exists
- the app blocklist can refuse a transfer the token would allow, and can never allow one the token refuses

**GiftEscrow tests:**
- createGift stores all fields correctly, including both dates and the raw amount
- createGift transfers tokens from sender to contract
- createGift emits GiftCreated with unlockDate and expiryDate
- createGift reverts on zero address recipient
- createGift reverts on zero token address
- createGift reverts on zero amount
- createGift reverts on a past non-zero unlock date
- createGift with unlockDate 0 stores block.timestamp and is immediately claimable
- createGift reverts when expiryDate is not after unlockDate
- createGift reverts on message over 280 bytes
- createGift reverts with TransferNotAllowed(code 2) when the sender is blocked, and no tokens move
- createGift reverts with TransferNotAllowed(code 3) when the escrow is blocked as receiver
- createGift reverts with TransferNotAllowed(code 4) when the escrow is blocked as executor
- constructor reverts on a zero gate address
- constructor reverts on a zero registry address
- createGift succeeds when the recipient is blocked, because the recipient is not checked at create time. This is the clean-refusal design, tested explicitly.
- claimGift transfers tokens to recipient
- claimGift changes status to Claimed
- claimGift emits GiftClaimed event
- claimGift reverts before unlock date
- claimGift reverts at or after expiry date
- claimGift reverts for wrong recipient
- claimGift reverts if the gift is not Pending
- claimGift does NOT revert when the eligibility check fails, it returns false
- claimGift changes status to Refused on eligibility failure
- claimGift emits GiftRefused with the code on eligibility failure
- claimGift refuses with code 6, Unverified, when the policy read reverts
- canClaim returns true on the first read, the policy flips, then claimGift records Refused and returns false. This is the race the UI must handle.
- a stricter test token that blocks the recipient only makes claimGift revert, leaves the status Pending, and does not write Refused
- after that recipient-only revert, refundGift still succeeds once the gift is past expiry
- a second stricter token that blocks every transfer out of the escrow also makes refundGift revert. The test asserts this and documents it as the issuer-controls limit, not an escrow bug.
- after a refused claim, refundGift succeeds for the sender
- refundGift transfers tokens back to sender
- refundGift changes status to Refunded
- refundGift emits GiftRefunded event
- refundGift reverts for wrong sender
- refundGift reverts for a Pending gift before expiry
- refundGift succeeds for a Pending gift at or after expiry in one transaction
- refundGift reverts if already refunded
- cancelGift returns the tokens before unlock and sets status Cancelled
- cancelGift emits GiftCancelled
- cancelGift reverts after unlock
- cancelGift reverts for wrong sender
- cancelGift reverts if the gift is not Pending
- canClaim returns true when pending, unlocked, before expiry and the gate allows
- canClaim returns false with code 4 for an unknown id
- canClaim returns false with code 2 before unlock
- canClaim returns false with code 3 at or after expiry
- canClaim returns false with code 1 when not Pending
- getGift returns correct struct
- getGiftsBySender returns only that sender's ids, in creation order
- getGiftsByRecipient returns only that recipient's ids, in creation order
- both return an empty array for an address with no gifts, and neither loops over gifts belonging to other users
- a malicious token cannot reenter claim, refund, cancel or create

### Integration tests (Phase 2)

- Full happy path: create, claim, verify balances
- Immediate unlock path: create with unlockDate 0, claim in the next block
- Full refusal path: create, make the registry policy refuse the recipient, claim returns false with Refused and the event, refund, verify balances
- Full expiry path: create with a short expiry, fast-forward, refund the still-Pending gift in one transaction, verify balances
- Cancel path: create, cancel before unlock, verify balances, then confirm cancel reverts after unlock
- Multiple gifts: create 5 gifts, claim 3, refuse 1, refund 1, cancel 1, verify all balances
- Concurrent claims: two recipients try to claim the same gift, only one succeeds
- Scope coverage: blocked sender fails on create, blocked receiver fails on claim, blocked executor fails
- Pause coverage: paused transfers fail on create and on claim with the Paused code

### Frontend tests (Phase 3)

- Wallet connection works
- Balances display correctly
- Send Gift form validates all fields, both dates and the byte counter
- Send Gift shows who holds the tokens before signing
- Send Gift transaction succeeds
- Inbox shows pending gifts
- Claim button disabled before unlock date
- Claim button enabled after unlock date when canClaim returns true
- Claim button disabled with the sentence for the code when canClaim returns non-zero
- Claim button disabled at or after expiry
- Claim transaction succeeds
- Claim refusal shows the correct modal and sentence for the returned code
- A blocked sender whose escrow is fine gets code 2 on Send, and the Send screen says "You can't send this stock right now."
- A claim refused because the escrow is blocked as sender gets code 6 on Claim, and the Claim screen says "This gift can't be claimed right now.", not "You can't send this stock right now."
- An admin-blocked sender gets "This wallet can't send gifts right now.", not a receive message
- An admin-blocked recipient gets "This wallet can't receive gifts right now."
- canClaim true at read time but refusal at execution time shows the refusal modal, not the generic error state
- a token-side failed claim shows the "can't be claimed right now" message and leaves the gift in the list as still claimable
- Refund button appears for refused, expired and pending-past-expiry gifts
- Refund transaction succeeds
- Cancel button appears only for pending gifts before unlock
- Cancel transaction succeeds
- All empty states display correctly
- All loading states display correctly
- All error states display correctly
- Responsive design works on mobile, tablet, desktop
- The disclosure footer "Demo stocks. Not real shares." is visible on Home, Send Gift, Inbox and inside the Claim modal

### Sepolia tests (Phase 4)

- Create the blocklist policy in the real registry and record the returned id
- Deploy the five test tokens, EligibilityGate and GiftEscrow to Base Sepolia
- Verify all contracts on Sepolia Basescan
- Read policyId for all three scopes on each token and confirm they match the ids we set
- Read isPaused(0) and confirm it is false
- Confirm the real registry returns false for the blocked demo recipient
- Send a gift of test NVDAc to the second wallet, claim it, verify the balance moves
- Send a gift of test CRWVc to the blocked recipient, confirm canClaim returns the ReceiverBlocked code
- Claim anyway, confirm status becomes Refused, GiftRefused fired, and the transaction succeeded
- Refund, confirm the tokens return
- Create a gift with a short expiry, wait, refund a Pending gift in one transaction
- Create a gift, cancel before unlock, confirm the tokens return
- Confirm a refused gift is NOT stranded, which was the bug the corrected claimGift prevents
- Confirm the UI shows no testnet badge and no issuer notice, that the disclosure footer "Demo stocks. Not real shares." is present on every screen, and that the README and demo carry the full issuer disclosure
- Verify all transactions on Sepolia Basescan
- Frontend deployed to Vercel
- Full flow works on the deployed site

---

## 12. DEPLOYMENT PLAN

### Contract deployment

**Network:** Base Sepolia
**RPC:** https://sepolia.base.org
**Chain ID:** 84532
**Explorer:** https://sepolia.basescan.org

REVISED 13 Nov 2026. This section used to target Base mainnet. The user has ruled out mainnet, so it now targets Base Sepolia. No stock tokens exist there, so we deploy our own five test tokens that point at real policies in the real Sepolia registry. The product contracts are unchanged. Reasoning in `04-tokens/testnet-vs-mainnet.md`.

**Deployment order:**
1. Create the blocklist policy in the real registry. Record the returned id.
2. Deploy the five test tokens with 8 decimals and their policy ids.
3. Mint demo balances to the sender wallet.
4. Deploy EligibilityGate.sol with 0x8453000000000000000000000000000000000002 as the registry.
5. Note the EligibilityGate address.
6. Deploy GiftEscrow.sol with the EligibilityGate address as the constructor argument.
7. Note the GiftEscrow address.
8. Verify all contracts on Sepolia Basescan.

**Admin wallet:** 0xd2D0Fc283785270D3273166Be7B2c6372d3800f1
The private key stays in .env and never enters the repo.

**Environment variables (never commit to git):**
- PRIVATE_KEY=0x... (admin wallet private key)
- SEPOLIA_RPC_URL=https://sepolia.base.org
- ETHERSCAN_API_KEY=... (for contract verification on Sepolia Basescan)

### Frontend deployment

**Platform:** Vercel
**Framework:** Next.js
**Build command:** npm run build
**Output directory:** .next

**Environment variables (set in Vercel dashboard):**
- NEXT_PUBLIC_GIFT_ESCROW_ADDRESS=0x... (deployed GiftEscrow address)
- NEXT_PUBLIC_ELIGIBILITY_GATE_ADDRESS=0x... (deployed EligibilityGate address)
- NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=... (from WalletConnect dashboard)
- NEXT_PUBLIC_BASE_RPC_URL=https://sepolia.base.org

**Deployment steps:**
1. Push code to GitHub repository
2. Import repository in Vercel dashboard
3. Set environment variables
4. Deploy
5. Test deployed site
6. Add custom domain if desired (optional)

---

## 13. SUBMISSION CHECKLIST

Before December 5, ensure:

- [ ] Policies created in the real Sepolia registry and ids recorded
- [ ] Five test tokens deployed to Base Sepolia
- [ ] EligibilityGate and GiftEscrow deployed to Base Sepolia
- [ ] Contracts verified on Sepolia Basescan
- [ ] Frontend deployed to Vercel
- [ ] Full flow tested on the deployed site
- [ ] Demo video recorded (under 3 minutes)
- [ ] Demo video uploaded and link accessible
- [ ] GitHub repository public
- [ ] README.md written with project description, tech stack, contract addresses, deployed site link, demo video link, the custody section, the token issuer caveat, the test token disclosure, a line stating the admin key is testnet only and never used on mainnet, a note that gift lists come from the indexed view calls and that events are the audit trail rather than the UI read path, and the refusal code table so a reader of an event log can decode it
- [ ] Hackathon application form filled out
- [ ] Application submitted before deadline

---

## 14. WHAT SUCCESS LOOKS LIKE

**Functional success:**
- User can connect wallet on Base Sepolia
- User can see test token balances as cartoon images
- User can send a gift with a message, an optional unlock date or immediate claim, and an expiry date
- Recipient can claim after unlock and before expiry
- canClaim shows the real eligibility answer before the recipient signs
- A refused claim records Refused, emits the code, succeeds, and does not strand the gift
- Sender can refund refused or expired gifts, and pending gifts past expiry, in one transaction
- Sender can cancel before unlock
- The app shows who holds the tokens before acceptance
- All transactions visible on Sepolia Basescan
- Demo video shows: create, send, claim, refusal, refund

**Hackathon success:**
- Project does the four things 1.4 asks for: a gift with a message and dates, an eligibility check before claim, clear custody before acceptance, and a clean refund when a recipient cannot receive or the gift expires
- Demo video is clear and under 3 minutes
- Deployed site works without errors
- Contracts are verified and readable
- Submission is complete before December 5

**Not success criteria:**
- Number of users (hackathon is about the build, not adoption)
- Large gift amounts (the test tokens have no value)
- Perfect artwork (placeholders acceptable until Phase 5)

Note on testnet: this build is testnet only by the user's instruction. Base does not penalise testnet. The five tokens are ours and we say so. The PolicyRegistry is real, so every eligibility decision is real. We never claim Coinbase blocked anyone.

---

END OF GUIDE