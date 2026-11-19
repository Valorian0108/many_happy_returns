# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People who hold stock tokens on Base and want to give some to a friend or a family member, with a note and sometimes a future unlock date. The recipient may be new to crypto wallets. Their job: hand over stock without handing over risk. On the receiving side the job is to open a gift and keep it, or to see plainly why they cannot.

## Product Purpose

A gifting layer for stock tokens. The escrow holds a gift until the recipient claims it. Eligibility to transfer is checked when the gift is created and again when it is claimed. A refusal is recorded, not a crashed transaction, and the stocks return to the sender on refusal, expiry or cancel. Success means every gift ends with the recipient holding the stocks or the sender getting them back. Nothing is ever stranded.

## Positioning

Other gifting flows fail silent or revert. This one records a refusal onchain with a reason code that the UI translates per screen, because the same transfer role is a different person on send and on claim. Every gift has a defined exit: claim, refund or cancel, each with its own window. Custody is stated plainly: the escrow holds, the sender keeps rights until unlock, the recipient holds a conditional claim that becomes real at unlock.

## Operating Context

Hackathon entry for Base Stocks Maxxing Season, Nov 5 to Dec 5 2026. Testnet only. Development runs against a local Hardhat chain seeded by `contracts/scripts/seed-local.js`. Public deployment is Vercel through the user's own dashboard. Judges read the README and watch a demo video; that is where the testnet and issuer disclosures live.

## Capabilities and Constraints

- Testnet only. No mainnet deployment, no real money.
- Two contracts: GiftEscrow and EligibilityGate. No NFT, no wrapper, no mint or burn.
- Four screens: Home, Send Gift, Inbox, Claim modal. Refund and cancel live on Home.
- Five stock symbols in the frontend. The escrow itself is token-agnostic.
- Plain-language UI. A banned-word list keeps infrastructure terms out of user-facing copy. One approved exception: a footer on every screen reading "Demo stocks. Not real shares."
- Contracts return refusal codes, never sentences. The frontend owns all wording through two decode tables, one for the Send screen and one for the Claim screen.
- Gift lists read from indexed view calls (sentGiftIds, receivedGiftIds, then a getGift multicall). Event logs are the audit trail, not the list source, because the public Sepolia RPC caps eth_getLogs at a 200-block range.
- Coinbase deploys no stock tokens to any testnet, so the demo uses five test tokens we issue against the real Sepolia PolicyRegistry. Disclosed in the README and the demo, never in the UI.
- Undecided, all Phase 4 or later: WalletConnect project id, faucet choice, Vercel project, Phase 5 artwork.

## Brand Commitments

Name: Many Happy Returns. Voice: plain human speech, short complete sentences, no hype, no crypto jargon. The visual direction is locked separately as v5 "gift shop" and is recorded in `00-plan/decision-log.md` and section 6 of `00-plan/COMPLETE-BUILD-GUIDE.md`; it is deliberately not restated here.

## Evidence on Hand

- 67 contract unit tests passing, in `contracts/test/`.
- `contracts/scripts/test-flow.js`: 27 of 27 checks on the full gift story including refusal and refund.
- `contracts/scripts/test-expiry-cancel.js`: 17 of 17 checks on expiry and cancel.
- A seeded local story for UI work, `contracts/scripts/seed-local.js`.
- Absences future work must not fabricate: no real Coinbase stock tokens exist on any testnet; there are no user testimonials; there is no mainnet deployment; there is no artwork yet, and Phase 5 placeholders stand in until then.

## Product Principles

1. Custody clarity is the product. Every state answers who holds the stocks.
2. A refusal is a recorded outcome, not a crashed transaction.
3. Every gift has an exit, and each exit has a defined window.
4. Plain language above machinery. The UI never names infrastructure, except the one disclosure line.
5. Testnet honesty: one footer line on every screen, full disclosure in the README and the submission.

## Accessibility & Inclusion

A focus-visible outline on every interactive element. Measured contrast at or above 4.5:1 for every text pairing in use. No horizontal scroll at 375px width. Decorative marks are hidden from screen readers.
