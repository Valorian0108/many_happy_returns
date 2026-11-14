Gift record
- giftId: unique number
- sender: wallet address
- recipient: wallet address
- stockToken: contract address of the stock being sent
- amount: raw token units, never a share count
- unlockDate: earliest date the recipient can claim. 0 means unlock immediately, and the contract stores block.timestamp.
- expiryDate: date after which an unclaimed gift can be refunded. Always greater than unlockDate.
- message: optional string, max 280 bytes
- status: pending, claimed, refused, refunded, cancelled. "Expired" is a UI badge derived from expiryDate, not a stored status.
- refusalReason: a refusal code from the escrow's ClaimCode enum, set only when status becomes Refused. 0 otherwise. CLARIFIED 14 Nov 2026: it stores the MAPPED ClaimCode (gate 1 to 6 map to ClaimCode 5 to 10), never the raw gate code, because the UI decodes refusals with the single Claim table. The frontend decodes it.

Eligibility record
- tokenAddress: contract address
- scope: TRANSFER_SENDER_POLICY, TRANSFER_RECEIVER_POLICY or TRANSFER_EXECUTOR_POLICY
- policyId: the onchain policy to check, read from the token
- account: the address being checked
- result: allow or block
- code: one number from the Refusal enum. No sentence is stored in a contract. The frontend owns the wording.

Custody
- While pending, the GiftEscrow contract holds the tokens.
- The sender can cancel before unlock and refund after refusal or expiry. Immediate-unlock gifts have no cancel window.
- The recipient has a conditional claim from unlock to expiry.

No collectible record. No quest record. The stock token is the asset. The cartoon image is frontend only.
