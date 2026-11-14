Refund and expiry mechanics

Rewritten 13 Nov 2026. The old version used one date for both unlock and expiry, which made the claim window zero-length. It also said a frontend load could change onchain status, which is false.

Two dates

Every gift has an unlock date and an expiry date.

- Unlock date: the earliest moment the recipient can claim. It is optional. 0 means claim immediately, and the contract stores the current time.
- Expiry date: the moment an unclaimed gift becomes refundable.
- Expiry must be after unlock. The contract rejects anything else.
- Defaults: unlock is 7 days after sending, or immediate if the sender chooses. Expiry is 30 days after unlock.

The claim window is the time between unlock and expiry. It is never zero.

Claim

`claimGift` requires:

- status is Pending
- current time is at or after unlock
- current time is before expiry
- caller is the recipient

If eligibility passes, the tokens move to the recipient and status becomes Claimed.

If eligibility fails, status becomes Refused, `GiftRefused` is emitted with the refusal code, and the call returns false. The transaction succeeds. It does not revert, because a revert would undo the refusal and strand the gift.

Refund

`refundGift` requires:

- caller is the sender
- status is Refused, or Pending past the expiry date

It transfers the tokens back to the sender, sets status to Refunded, and emits `GiftRefunded`.

A Pending gift past expiry can be refunded in one transaction. The sender does not need to call a separate expiry function first.

There is no eligibility check on the refund path. The tokens go back to the person who already held them. Adding a gate there would create a second way to strand a gift.

One honest caveat: the token's own policy still applies to the transfer. If the issuer blocks the original sender after the gift was created, the return transfer can still revert. We cannot override an issuer block, and we do not pretend to.

Cancel

`cancelGift` requires:

- caller is the sender
- status is Pending
- current time is before unlock

It returns the tokens and sets status to Cancelled.

Why before unlock: after unlock the recipient can claim, so the sender must not be able to pull the gift out from under them. Before unlock the recipient has no exercisable claim, so a wrong address can be corrected.

The same issuer caveat as the refund path applies: if the token policy blocks the original sender, the return transfer can revert. We cannot override an issuer block.

Expiry display

The UI shows "expired" when the expiry date passes. No onchain transaction is needed to mark it. The status stays Pending until the sender refunds, and the refund is allowed because the date has passed.

`checkExpiry` is removed. It was permissionless and, with one shared date, let anyone expire a gift one second after it became claimable. Two dates and a one-transaction refund remove both the griefing vector and the extra transaction.

Statuses

Pending, Claimed, Refused, Refunded, Cancelled.

- There is no Expired status. Expiry is a date. The UI shows a gray "Expired" badge for a Pending gift past its date, and refundGift sets Refunded directly.
- Cancelled is the sender's pre-unlock withdrawal.
- Refunded is the return after refusal or expiry.

No quest expiry. Quests are parked.
