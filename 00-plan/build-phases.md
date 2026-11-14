Build order: foundation first, then the next layer

Dates: Nov 13 to Dec 5, 2026. 22 days. The phases below use 20 and leave 2 days of buffer. The deadline is not a reason to cut a feature. If a phase slips, cut scope from the phase, not from correctness.

Phase 1: Foundation, Nov 13-16
Write the contracts. Define the data model. Configure Base Sepolia in Hardhat. Write the five test token contracts and a local mock registry for unit tests. No UI yet. No Sepolia deployment yet. Just code that compiles and tests that pass.

Deliverable: GiftEscrow, EligibilityGate and the five test token contracts compile. Unit tests pass, including the refusal and refund path.

Phase 2: Core mechanics, Nov 17-18
Run the full flow on a local Hardhat chain with the mock registry. Create, claim, refuse, refund, cancel, and refund a pending gift past expiry. Assert every balance before and after.

Deliverable: Hardhat tests and a local deployment script prove the whole story with assertions. No simulated demo playback.

Phase 3: UI, Nov 19-25
Build the screens. Connect the wallet. See tokens as cartoon images. Send a gift. Claim a gift. Refund a failed gift. Cancel a pending gift. Show who holds the tokens.

Deliverable: the full flow works in a browser against the local chain.

Phase 4: Sepolia, Nov 26-28
Deploy the real registry policy, the five test tokens, EligibilityGate and GiftEscrow to Base Sepolia. Fund three wallets from a faucet. Run the full flow on the deployed contracts. Fix what breaks.

Deliverable: a working dApp on Base Sepolia with all flows tested by real transactions.

Phase 5: Polish and submit, Nov 29-Dec 2
Add the cartoon artwork. Record the demo video from the real UI. Write the README and the submission. Final test.

Deliverable: submitted project with a working demo, deployed site, and a public repo.

Buffer: Dec 3-4
Reserved for anything that slips. Not planned work.

Rule: Do not start phase two until phase one compiles. Do not start phase three until phase two works on a local chain. Do not start phase five until phase four works on Sepolia.

Network correction, 13 Nov 2026
This file used to say Base mainnet. The user has ruled out mainnet. The build now targets Base Sepolia. B20 stock tokens do not exist there, so we deploy five ERC-20 test tokens that implement the B20 policy surface and point at real policies in the real Sepolia registry. Locally, unit tests use a mock registry. On Sepolia, the gate talks to the real registry at 0x8453000000000000000000000000000000000002. See 04-tokens/testnet-vs-mainnet.md and 00-plan/decision-log.md.
