Complete screen list

1. Home - connect wallet, see balances as cartoon images, see incoming gifts, see sent gift status, refund or cancel
2. Send Gift - select stock, recipient, amount, message, unlock date or immediate claim, expiry date, confirm. Shows who holds the stocks while pending.
3. Inbox - gifts waiting for the user, plain-language reason, claim button
4. Claim - success or refusal message, plus who holds the stocks before acceptance

Refund and cancel are part of Home. When a gift is refused, or pending past expiry, the sender sees a Refund button. When a gift is pending before unlock, the sender sees a Cancel button.

Each screen needs a mobile version and a desktop version.
Each screen needs a loading state and an error state.

Profile is merged into Home. Wallet address and disconnect button appear in the top bar.

Plain language
No screen names the machinery. No badge, no banner, no notice about testnets, contracts, escrow, policies or registries. Base is understood by web2 users because the interface hides that layer, and this app follows the same rule. One exception: every screen carries a small footer, "Demo stocks. Not real shares.", because the public link shows these as holdings and a visitor cannot work that out alone. It names no machinery. The full copy rule is in 00-plan/COMPLETE-BUILD-GUIDE.md section 5, including the two code to sentence tables, one for Send and one for Claim.

Honesty
The disclosure that the five tokens are ours and that this is a testnet build lives in the README, the demo video and the hackathon submission. It does not live in the product UI. We never claim a real issuer blocked a real holder. The wallet connector names the network itself, so the user is never misled about where they are.
