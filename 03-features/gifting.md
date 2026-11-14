Gifting feature

What it is
A user sends a stock token to another user. The token sits in the GiftEscrow contract until the recipient claims it, the sender cancels before unlock, or the gift expires.

How it works
Sender picks a token from their balance. Picks a recipient. Sets an unlock date, or chooses immediate claim. Sets an expiry date. Adds an optional message. Confirms. The token moves from the sender's wallet into the GiftEscrow contract.

Recipient opens the app. Sees the gift. The app checks eligibility before enabling Claim. After unlock, the recipient claims. If allowed, the token moves from escrow to the recipient. If not, the gift is marked Refused with a refusal code and the sender can refund.

Corrected 13 Nov 2026. This used to say the claim reverts. A revert would undo the Refused status and leave the gift stuck in escrow forever with no refund path. The refused claim must succeed as a transaction and write the Refused state. Detail in gating-eligibility.md.

If the unlock date passes and the recipient never claims, the gift becomes refundable at the expiry date. The sender refunds in one transaction and gets the token back.

If the sender sent to the wrong address, they can cancel before unlock. After unlock the recipient can claim, so cancel is closed. If the gift unlocks immediately, there is no cancel window.

Who holds the token

While a gift is Pending, the GiftEscrow contract holds the tokens. It is the legal and technical custodian.

- The sender has a right to cancel before unlock. If the gift unlocks immediately, that right is gone from the start.
- The sender has a right to refund after a refusal or after expiry.
- The recipient has a conditional claim that becomes exercisable at unlock and ends at expiry.
- Neither party can move the tokens outside those rules. No escrow admin can move them, because there is no escrow admin. The token's own issuer controls still apply, and the README says so.
- On claim, ownership transfers to the recipient.
- On refund or cancel, ownership returns to the sender.

The UI shows this in plain words on the Send screen and in the Claim modal. The README has a section for it. Base's 1.4 asks for it explicitly, so it is not left to inference.

Corporate actions

The escrow holds raw token units. A multiplier change applies to those units. There is no separate dividend or corporate-action ledger in the escrow. Whoever receives the gift receives the adjusted value. If the gift is refunded, the sender receives it.

Cartoon images
The frontend maps each token address to a cartoon image. NVDAc shows as a cartoon Nvidia character. The image is just the UI. The token underneath is the real ERC-20 or B20 token.

Token list
On testnet, the five tokens are ours. On mainnet, they would be the five Coinbase B20 tokens. The contract and the gate do not change. See 04-tokens/supported-stocks.md.
