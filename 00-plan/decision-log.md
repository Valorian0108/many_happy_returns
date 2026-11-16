# Decision log

This is the memory of the project. Every approved decision, every finding that changed the plan, and every external review verdict goes here with a date. If a later entry contradicts an earlier one, the later entry wins and the earlier one is marked SUPERSEDED.

Status tags:
- APPROVED: the user approved it.
- ADOPTED: the builder adopted it and told the user. The user can still overturn it.
- FINDING: a verified fact. No decision attached unless one is stated.
- SUPERSEDED: replaced by a later entry.
- REJECTED: considered and dropped.

---

## 13 Nov 2026

### Product and scope

1. **Track and idea.** Meme and Community Economies, Track 1, idea 1.4 "Giftable stock collectibles". Confirmed against base.org/stocksmaxxing and the Official Rules. APPROVED.

2. **Product shape.** A gifting layer for stock tokens. The cartoon character is the gift's identity. The product is not a community platform. No feed, no leaderboard, no social graph. APPROVED.

3. **No NFT, no wrapper, no mint or burn.** The stock token is the asset. The cartoon image is frontend-only artwork mapped by token address. APPROVED.

4. **Two contracts.** `GiftEscrow` and `EligibilityGate`. Nothing else. APPROVED.

5. **Four screens.** Home, Send Gift, Inbox, Claim modal. Refund and cancel live on Home. APPROVED.

6. **Quests parked. Community feed dropped.** APPROVED.

7. **No partner integration.** Five of the seven Track 1 partners are launchpads. We launch no token, so we are not positioned for partner prizes. We compete for Base's own pool and the build-in-public award. APPROVED.

8. **No admin rescue function in GiftEscrow.** It would undermine the custody clarity that is the product. APPROVED.

### Network

9. **Testnet only.** The user instructed that this build cannot use mainnet. Every plan is now written for testnet. APPROVED.

10. **Base Sepolia is the target.** Chain ID 84532. RPC `https://sepolia.base.org`. Explorer `https://sepolia.basescan.org`. ADOPTED.

11. **No mainnet deployment.** Removed from phases, deployment, checklist and success criteria. APPROVED.

12. **Testnet is not penalised.** The Official Rules say: "Entrants may use a Base testnet. Testnet Submissions will not be judged less favorably because they were built on testnet." FINDING.

13. **B20 stock tokens exist only on Base mainnet.** NVDAc, MSTRc, AAPLc, TSLAc and CRWVc return no code on Sepolia. The B20 factory reports them as not initialized. Coinbase's tokenized stocks API lists only chain 8453. FINDING.

14. **The Sepolia PolicyRegistry is real.** `0x8453000000000000000000000000000000000002` returns `0xef` code on Sepolia and answers real policy queries. It has its own policy set, separate from mainnet. `policyExists` returns true for policies 2, 4 and 6. `policyAdmin` returns a real EOA. `isAuthorized` returns proper answers, including the invert-bit fail-closed case. FINDING.

15. **`createPolicy` works on Sepolia.** An `eth_call` to `createPolicy(admin, BLOCKLIST)` returned a new policy id, different on each network. It did not revert with an auth error. This is strong evidence that policy creation is permissionless, as Base's source says. Not yet confirmed with a mined transaction. FINDING.

16. **`updateBlocklist` enforces the policy admin.** A call from a non-admin was rejected with a distinct auth error. FINDING.

17. **`createB20` does not work reliably anywhere we can reach.** It reverts on Base mainnet, Base Sepolia and Vibenet. The factory does decode the call: version 0 returns a clean `UnsupportedVersion(0, ASSET)`. Version 1, the valid version, fails with a generic revert. This looks like an activation gate. We will not depend on creating real B20 tokens. FINDING.

18. **Vibenet exists but is not the target.** Chain ID 84538453, public faucet, B20 listed as live. Base warns that state may be reset without notice. We use Sepolia. FINDING, ADOPTED.

19. **Foundry v1.8.4 and later runs Base's real precompiles locally.** `hardfork = "base:Cobalt"` enables the B20 factory, B20 tokens, PolicyRegistry and ActivationRegistry in `forge test` and `anvil`. We use this for contract tests. FINDING, ADOPTED.

20. **Our own five test tokens on Sepolia.** No stock tokens exist there, so we deploy five ERC-20 contracts with the same symbols, 8 decimals, and the B20 policy surface. They point at real policies in the real Sepolia registry. The escrow and gate logic is identical to what a mainnet build would use. ADOPTED.

21. **What is real and what is ours.** Real: the chain, the wallets, the token transfers, the PolicyRegistry, the policy decisions, the escrow, the refunds. Ours: the five token contracts and the issuer policies, because Coinbase does not deploy stocks to testnet. This is disclosed in the demo and the README. ADOPTED.

22. **No real money.** Testnet ETH only. No purchases, no mainnet gas. APPROVED.

### Eligibility

23. **`isAuthorized` lives on the registry, not on the token.** The token exposes `policyId(bytes32 scope) returns (uint64)`. The registry exposes `isAuthorized(uint64 policyId, address account) returns (bool)`. The old design called `isAuthorized` on the token. That would have reverted on every real token. ADOPTED. Supersedes the earlier spec.

24. **The old hardcoded policy 5 is wrong.** Policy 5 is the mainnet stock tokens' current transfer policy, not a universal constant. Policy ids are per token and per scope. The contract must read the id from the token every time. ADOPTED. Supersedes the earlier spec.

25. **Selector.** `policyId(bytes32)` is `0xdb3de624`. It is the selector every live stock token answers to. `policyID(bytes32)` is a different selector, `0xf6363086`, and is not the one to use. FINDING.

26. **Three scopes are checked.** `TRANSFER_SENDER_POLICY` on `from`, `TRANSFER_RECEIVER_POLICY` on `to`, and `TRANSFER_EXECUTOR_POLICY` on the caller. The token enforces all three on every transfer. The gate mirrors that check on create and on claim, because those are the two points where a refusal must be caught and recorded instead of reverting. Refund and cancel are left to the token's own enforcement. ADOPTED.

27. **Pause is checked.** `isPaused(0)` is the `TRANSFER` feature. If paused, the gate refuses with a clear reason. ADOPTED.

28. **Fail closed.** If the token policy cannot be read, the gate returns false with the Unverified code. The old design failed open. That made the compliance check cosmetic. ADOPTED. Supersedes the earlier spec. The code replaced the old sentence in the third review, 13 Nov 2026.

29. **Real Sepolia policies.** Each test token points at a policy created in the real registry. The refusal demo uses a real BLOCKLIST policy with the demo recipient on it. The registry returns false. We are the issuer of the test token and we say so. ADOPTED.

30. **Admin blocklist is additive.** The app-level blocklist can refuse a transfer on top of the token policy. It never replaces or bypasses the token policy. ADOPTED.

31. **Whitelist mode is removed.** It bypassed the token policy entirely, so toggling it silently disabled eligibility. Removed from the gate. ADOPTED.

32. **Reason strings.** The gate returns a human-readable reason with every decision: allowed, blocked by app administrator, blocked by token policy, token transfers are paused, eligibility could not be verified. ADOPTED. SUPERSEDED by the third review, 13 Nov 2026: sentences in the contract are wrong because the same role is a different person on create and on claim. The gate now returns a `Refusal` code and the escrow returns a `ClaimCode`. The frontend owns the wording.

### Refusal, expiry and refunds

33. **`claimGift` must not revert on ineligibility.** A revert undoes the state write and the event, leaving the gift Pending forever with no refund path. The gift is marked Refused, `GiftRefused` is emitted, the call returns false, and the transaction succeeds. APPROVED. This was fixed before the external review and is still correct.

34. **Unlock and expiry are separate.** The old spec used one date for both, which made the claim window zero-length and let anyone expire a claimable gift one second after unlock. `expiryDate` is now a second field. It must be greater than `unlockDate`. ADOPTED.

35. **One-transaction refund.** `refundGift` accepts a Refused gift, or a Pending gift past `expiryDate`. The sender does not need a separate `checkExpiry` transaction. ADOPTED.

36. **`checkExpiry` is removed.** The UI computes "expired" from the date. No onchain write is needed, and no one can grief the claim window. ADOPTED.

37. **`cancelGift` is added.** The sender can cancel only while the gift is Pending and before the unlock date. It returns the tokens and sets status Cancelled. This closes the wrong-address hole without letting the sender pull a gift out from under a recipient who can already claim. ADOPTED.

38. **No eligibility check on the refund path.** The refund returns tokens to the person who already held them. Adding a gate there would create a second way to strand a gift. The token's own policy still applies to the transfer, and we disclose that an issuer block on the original sender would still block the return. ADOPTED.

### Contract detail

39. **Raw token units only.** The escrow stores and transfers raw units. The multiplier only changes the display. A split cannot break an unclaimed gift. APPROVED.

40. **Reentrancy guard.** `createGift`, `claimGift`, `refundGift` and `cancelGift` are `nonReentrant`. ADOPTED.

41. **Message length is bytes.** The contract enforces `bytes(message).length <= 280`. The UI counts UTF-8 bytes, so emoji do not disagree with the contract. ADOPTED.

42. **List reads.** `getGiftsBySender` and `getGiftsByRecipient` stay for the demo and are marked demo-only. The frontend reads events for the real list path. ADOPTED. SUPERSEDED on 14 Nov 2026 by Finding B: the public Sepolia RPC caps `eth_getLogs` at a 200-block range, so events cannot source the lists. These two functions are now the read path, backed by per-user index arrays, and the full-scan loop is gone.

43. **XSS.** React escapes text by default. The app never renders the message with `dangerouslySetInnerHTML`. ADOPTED.

44. **Admin is a single EOA.** Fine for a demo. Disclosed as a centralisation and censorship vector in the README. ADOPTED.

### Ownership before acceptance

45. **The escrow holds the tokens while a gift is Pending.** The sender has a right to cancel before unlock and to refund after refusal or expiry. The recipient has a conditional claim that becomes exercisable at unlock and ends at expiry. On claim, ownership transfers to the recipient. On refund or cancel, it returns to the sender. ADOPTED.

46. **Corporate actions follow the raw units.** A multiplier change applies to the tokens held in escrow. There is no separate dividend ledger. Whoever receives the gift receives the adjusted value. If the gift is refunded, the sender receives it. ADOPTED.

47. **This gets its own UI copy and README section.** The track asks for it explicitly. It is not left to inference. ADOPTED.

### Track positioning

48. **The track is Meme and Community Economies.** The track name was correct. The tension is real: the product is a gifting tool, not a community. The answer is positioning, not a new feature. The cartoon character is the gift's identity. The submission describes a meme-native way to circulate stock tokens between people, with a compliance gate that makes handing one to someone else safe. No feed is added. ADOPTED.

49. **Timeline is 22 days, not four weeks.** Nov 13 to Dec 5 inclusive. The phase plan is compressed and carries buffer. The deadline is not used as a reason for any cut. FINDING, ADOPTED.

50. **The escrow is token-agnostic.** It does not hardcode the five token addresses. The five-token limit is a frontend rule. This keeps the contract simple and lets it work with any B20 stock token without a redeployment. ADOPTED.

51. **No admin field on GiftEscrow.** The escrow has no owner, no rescue function and no upgrade path. The gate has the only admin surface, and it is additive. ADOPTED.

52. **SafeERC20 and ReentrancyGuard.** The escrow uses OpenZeppelin SafeERC20 for all token movements and ReentrancyGuard on the four state-changing functions. ADOPTED.

53. **The unlock date is optional.** 1.4 says optional. A value of 0 means claim immediately, and the contract stores block.timestamp. A non-zero value must be in the future. This closes a track-fit gap in the earlier spec, which forced every gift to wait. ADOPTED.

54. **The Expired status is removed from the enum.** Nothing wrote it. Keeping a dead state implies an onchain expiry event that does not exist, and `refundGift` had an unreachable branch. Expiry is a date the UI compares, and `refundGift` handles a Pending gift past expiry directly. Removed 13 Nov 2026. ADOPTED. Supersedes the earlier "keep it for display" note.

55. **No testnet or issuer disclosure in the UI.** The user's reason: Base is one of the chains web2 users understand because the interface abstracts crypto language away. A badge and an issuer notice would put the machinery back in front of the user. Removed both. The disclosure moves to the README, the demo video and the hackathon submission, where the judges actually read it. The wallet connector still names the network, so nobody is misled about where they are. APPROVED. Supersedes the badge and issuer-notice note in the consistency pass. PARTLY SUPERSEDED by decision 57.

57. **One disclosure line in the UI.** Every screen carries a footer: "Demo stocks. Not real shares." Inter regular, 12px, gray, centered, under the content, never interrupting a flow. Present on Home, Send Gift, Inbox and the Claim modal. This is not the badge or the issuer notice from decision 55, and those stay removed. The difference: a badge and an issuer notice name the machinery, this line names only the fact that the assets are not real. It uses no banned word, and it says "stocks" rather than "tokens" because that is the word the rest of the app uses. The reason it exists is that the deployed link is public and shows NVDAc and MSTRc as holdings. Without this line, the build's honesty depends on a visitor opening the README. Raised by the third external review, approved by the user. APPROVED.

56. **Plain language rule for all UI copy.** No user-facing string names the infrastructure. Banned: escrow, contract, registry, policy, gas, revert, transaction hash, chain, testnet, mainnet, precompile, decimals, raw units. The contracts keep precise refusal codes for the event log and the explorer, never sentences. The frontend owns all wording and maps each code per screen, because the same transfer role is a different person on Send and on Claim. Status badges use Waiting, Claimed, Refused, Returned, Cancelled. One exception: the wrong-network prompt names the network, because the user cannot act without it. ADOPTED under the user's instruction.

---

## Findings from verification, 13 Nov 2026

All checks were read-only RPC calls. No keys, no gas, no transactions, no deployment.

### Base mainnet

- Chain ID 8453.
- NVDAc, MSTRc, AAPLc, TSLAc, CRWVc all return `0xef` code, which is the precompile marker.
- All five return decimals 8.
- All five bind `TRANSFER_SENDER_POLICY`, `TRANSFER_RECEIVER_POLICY`, `TRANSFER_EXECUTOR_POLICY` and `MINT_RECEIVER_POLICY` to policy 5, and `SEIZE_EXEMPT_POLICY` to 129.
- `policyId(bytes32)` works on all five. `policyID(bytes32)` reverts on all five.
- `multiplier()` and `uiMultiplier()` both return the same value. NVDAc's is about 1.00053793, so the multiplier surface is live and must not be assumed to be 1.
- `toUIAmount` and `fromUIAmount` work and are consistent with that multiplier.
- `pausedFeatures()` returns an empty array. `isPaused(0)` returns false.
- `policyAdmin(5)` is `0xec0f05c174e54fbf0fe16ad930a8afebce612812`.
- Policy 0 is the ALWAYS_ALLOW sentinel and returns true for everyone.

### Base Sepolia

- Chain ID 84532.
- The PolicyRegistry and ActivationRegistry return `0xef` code and answer calls.
- The B20 factory returns no code but answers view calls. `getB20Address` returns the same deterministic address as mainnet.
- No stock token has code on Sepolia.
- Policies 2, 4 and 6 exist, with admin `0xb651fa8958b04b19ded348ae821639ec53d24a26`. Policy 5 does not exist.
- `createPolicy` returned a new policy id, low byte 192. It did not revert.
- `createPolicyWithAccounts(admin, 0, [account])` simulated with `eth_call` and returned `0xc0`. Selector `0xa2d3044f`. This is the call the demo uses to seed a BLOCKLIST with the demo recipient already on it. Checked 13 Nov 2026. FINDING.
- The policy type enum is `BLOCKLIST = 0`, `ALLOWLIST = 1`, `UNION = 2`, `INTERSECT = 3`, confirmed in Base's `IPolicyRegistry.sol`. `createPolicy(admin, 0)` returns a BLOCKLIST id. `createPolicy(admin, 1)` returns an ALLOWLIST id. The id encodes the type in the top byte and a counter in the low byte. Types 2 and 3 revert with `IncompatiblePolicyType` when passed to `createPolicy`, which matches the source. FINDING.
- `invertedPolicyId(4)` returns `0x8000000000000004`, which is the invert bit.
- The activation registry has a real admin: `0x5f43072722f59964d886cbb507f6a85ca0759d42`.
- `isAuthorized(0, account)` returned true on Sepolia for two test accounts, so the always-allow sentinel works there. Policies 2, 4 and 6 also returned true for those accounts. This means policy 0 is safe for the four success tokens. Checked 13 Nov 2026 with a read-only `eth_call`.

### Base Vibenet

- Chain ID 84538453.
- Registry returns `0xef` and answers calls. `createPolicy` returned a new policy id, low byte 193.
- No stock token has code.
- `createB20` fails the same way as the other networks.
- Not selected as the target because Base warns that state may be reset without notice.

### Selector corrections

- `policyId(bytes32)` = `0xdb3de624`. Correct for the deployed tokens.
- `policyID(bytes32)` = `0xf6363086`. Not the one to use.
- `isAuthorized(uint64,address)` = `0x55a1179e`. Computed locally and checked against the live Sepolia registry.
- `0x59f02c4d` is not `policyId` and reverted on every token. It came from 4byte.directory, which is unreliable and is no longer used for selectors.
- `multiplier()` = `0x1b3ed722`. `uiMultiplier()` = `0xa60bf13d`.
- `isPaused(uint8)` = `0xbc61e733`. `pausedFeatures()` = `0xde9997e3`.
- `scaledBalanceOf(address)` = `0x1da24f3e`. `balanceOfUI(address)` = `0x437a9958`.
- `toUIAmount(uint256)` = `0x3248d4ff`. `fromUIAmount(uint256)` = `0x65cd9b3c`.
- `createPolicy(address,uint8)` = `0xca5d55f6`. `updateBlocklist(uint64,bool,address[])` = `0x5c4e51b8`.
- Scope constants are keccak of the role names and were recomputed with a self-tested keccak256. They match Base's `B20Constants.sol`.
- All selectors are now computed locally, not taken from a lookup service.

### Correction

An earlier log entry said Base's canonical `policyId(bytes32)` selector was broken on live tokens and that copying Base's interface would kill the eligibility check. That was wrong. The error came from trusting 4byte.directory. Base's interface is correct. The false entry is retracted here.

---

## External review of the build guide, 13 Nov 2026

The review was written against an older copy of the guide. Verdicts below.

### Fatal points

1. **"The refusal path is logically impossible because claimGift reverts."** Not true in the current guide. The revert was removed earlier on 13 Nov. Section 4 now says the refusal writes status, emits the event, returns false and does not revert. The reviewer is reading a pre-fix copy. NO ACTION. The reviewer's proposed split into `canClaim` plus `refuseGift` is not needed for correctness, but `canClaim` is a useful UI view and has been added.

2. **"unlockDate == expiryDate makes the claim window zero-length."** True. This was still in the guide. Fixed with a separate `expiryDate` that must be greater than `unlockDate`. ACTION TAKEN.

3. **"EligibilityGate fails open."** True. This was still in the guide. Fixed to fail closed. ACTION TAKEN.

4. **"Who owns the assets before acceptance is unaddressed."** True. The guide said the escrow holds tokens but did not answer the rights question. Fixed with explicit custody copy and a README section. ACTION TAKEN.

5. **"Auto-expire on frontend load is false."** True. The guide said a frontend load changes status. Fixed by letting `refundGift` accept a Pending gift past expiry, so no second transaction is needed. `checkExpiry` was removed. ACTION TAKEN.

### High-priority points

6. **"The B20 `isAuthorized(policyId 5)` premise is unverified."** Half right. The premise was unverified and it was also wrong. But the reviewer's proposed check is wrong too: `isAuthorized` is not on the token. It is on the registry. The token exposes `policyId(bytes32)`. We verified the real split and the real selector. ACTION TAKEN.

7. **"Testnet mocks will not implement the policy registry, so the demo only exercises the admin blocklist."** Not true on Sepolia. The PolicyRegistry is real there. Our test tokens point at real policies in it, so the refusal is a real registry answer. We still disclose that the token is ours, because the issuer is us, not Coinbase. ACTION TAKEN.

8. **"No cancel for pending gifts."** True. Added `cancelGift`, restricted to Pending and before unlock. ACTION TAKEN.

9. **"Whitelist mode bypasses issuer policy."** True. Removed whitelist mode. The admin blocklist is now additive only. ACTION TAKEN.

10. **"Timeline is wrong."** True. Nov 13 to Dec 5 is 22 days, not four weeks. Fixed. ACTION TAKEN.

11. **"Track-fit tension."** True, and the track name is correct. The fix is positioning: the cartoon character is the gift's identity, and the product is a meme-native gifting layer, not a community platform. No feature added. ACTION TAKEN.

### Medium points

12. **Loops over all gifts.** Accepted for the demo. Marked demo-only. The frontend reads events. NO CHANGE. SUPERSEDED on 14 Nov 2026. The loop is removed entirely and replaced with per-user index arrays, because the event read path is not viable on the public RPC.

13. **XSS via the message.** Real in general. React escapes by default and we do not use raw HTML. NO CHANGE beyond the rule.

14. **Admin is a single EOA.** Disclosed. NO CHANGE.

15. **No reentrancy guard.** True. Added `nonReentrant`. ACTION TAKEN.

16. **280 characters is bytes in Solidity.** True. Contract enforces bytes and the UI counts bytes. ACTION TAKEN.

17. **Hardcoded admin address.** Fine. The private key never goes near the repo. NO CHANGE.

### Review items that are wrong or stale

- The claim that the refusal path is impossible. Stale.
- The claim that the token should expose `isAuthorized`. Wrong; the registry does.
- The claim that testnet cannot exercise a real policy. Wrong on Sepolia.
- The claim that the project picked the wrong track. The track is correct; the positioning needed work.

---

## Guide consistency pass, 13 Nov 2026

The master guide now matches the corrected design. No code was written.

- Flows: Flow 1 has two dates, Flow 2 uses `canClaim`, Flow 3 covers pending past expiry, Flow 4 is a one-transaction refund, Flow 5 is cancel. A custody section answers who owns the assets before acceptance.
- Phase 2 expiry test no longer calls `checkExpiry`.
- Phase 3 uses Base Sepolia.
- Scope no longer lists mainnet deployment.
- Edge cases cover expiry ordering, cancel, refusal without revert, fail-closed and bytes.
- Test plan covers the three scopes, pause, refusal, refund, cancel and `canClaim`.
- Deployment, checklist and success criteria target Sepolia.

New ADOPTED details:

- A `MockPolicyRegistry` is a local Hardhat test fixture only. It is never deployed to Sepolia. Sepolia uses the real registry.
- The UI showed a "Base Sepolia testnet" badge and a one-line issuer disclosure. Both were removed later the same day. See decision 55.
- Expired is not a contract status. The UI derives it from the date for a Pending gift. `refundGift` handles a Pending gift past expiry directly and sets Refunded.
- Mainnet risk recorded: the issuer policy must authorize the escrow as receiver and executor. Not verified. Not relevant to Sepolia, where we control the policy.

### Files touched in the pass

- `00-plan/COMPLETE-BUILD-GUIDE.md`
- `00-plan/build-phases.md`
- `00-plan/project-overview.md`
- `01-foundation/contracts-list.md`
- `01-foundation/data-model.md`
- `02-ui/screens-list.md`
- `02-ui/interface-walkthrough.md`
- `03-features/gifting.md`
- `03-features/gating-eligibility.md`
- `03-features/refunds-expiry.md`
- `04-tokens/testnet-vs-mainnet.md`
- `04-tokens/supported-stocks.md`
- `04-tokens/b20-technical-facts.md`

---

## Second external review, 13 Nov 2026

The review was written against the corrected guide. Verdicts below. No code was written.

1. **"createGift reverts but claimGift returns false, and the principle is unstated."** TRUE. Fixed with a subsection in section 4: revert when no state exists yet, return false when the refusal must persist. The asymmetry is deliberate and now explained. ACTION TAKEN.

2. **"A gate-yes/token-revert is still possible, so the no-stranding guarantee is not a guarantee."** PARTLY TRUE. The real gap is that the superset assumption was unstated and untested. The blanket stranding claim is wrong, but the guarantee is narrower than the old text implied. On the gate-yes branch there is no Refused write yet, so a token revert undoes only the transfer attempt. The gift stays Pending. If the extra check blocks the recipient only, `refundGift` succeeds after expiry, so the failure is bounded. If the extra check blocks the escrow's outbound transfers in general, the refund also reverts and we cannot override the issuer. That is the issuer-controls caveat. Fixed by stating the assumption, adding both stricter-token tests, and scoping the guarantee to the escrow's own logic. The reviewer's suggested fix, catching the token revert and relabelling it Refused, is REJECTED: it would hide an accounting bug or an unknown issuer check behind a compliance word. ACTION TAKEN, proposed fix REJECTED.

3. **"canClaim can be true and then the claim refuses."** TRUE. The refusal modal already existed, but the race was not in the test plan. Added a race test with the mock registry flipping between calls, plus a frontend test. ACTION TAKEN.

4. **"The test token fidelity is underspecified, and it is the highest-risk item."** TRUE. This was the weakest part of the plan. Fixed with a full spec in section 4: exact interface, 8 decimals, `policyId` default 0, `isPaused(0)` is transfer, `uiMultiplier` 1e18, `transfer` and `transferFrom` enforce the three scopes and the pause at transfer time, the registry is a constructor argument, `approve` is not gated, mint and setters are deployer only. On Sepolia the constructor gets the real registry. Locally it gets the mock. It reverts with the real B20 errors, `PolicyForbids(bytes32,uint64)` `0xa43fec12` and `ContractPaused(uint8)` `0xfd8c4245`. Added `StricterTestToken` for the bounded failure and `FrozenTestToken` for the issuer limit. ACTION TAKEN.

5. **"createGift omits the recipient and the reason is unstated."** TRUE that it needed saying. Added a subsection: the recipient is checked at claim, not at create, because a recipient who cannot receive is the case the product exists to handle. Checking at create would turn the clean refusal into a create-time revert. ACTION TAKEN.

6. **"The custody section overreaches; the token issuer can still block."** TRUE. Added the caveat to the custody section and to `gifting.md`: no escrow admin can move the tokens, but the token's own issuer controls still apply. ACTION TAKEN.

7. **"The meme is thin. Make the gift itself meme-legible."** HALF TRUE. The gift card already is the meme: cartoon, message, unlock date. Fixed by making the card the open and close of the demo and the submission image. The reviewer's share-card suggestion is REJECTED as scope. No share button, no feed, no card generator. None are needed for 1.4. ACTION TAKEN as positioning only.

8. **Minor points.** All valid and fixed:
   - Read path was inconsistent. The UI now reads events only. `getGiftsBySender` and `getGiftsByRecipient` are debug helpers. REVERSED on 14 Nov 2026, see Finding B. The public RPC caps `eth_getLogs` at 200 blocks, so events cannot source the lists. The indexed view calls are the read path.
   - The hard-revert claim message is now specific: already claimed, returned, cancelled, still pending, unknown.
   - `isPaused(0)` was already verified today from Base's docs and `B20Constants.sol`. Kept as a one-line Phase 1 recheck.
   - The README now states the admin key is testnet only and never used on mainnet.

### Files touched in this pass

- `00-plan/COMPLETE-BUILD-GUIDE.md`
- `00-plan/decision-log.md`
- `02-ui/screens-list.md`
- `02-ui/interface-walkthrough.md`
- `03-features/gating-eligibility.md`
- `03-features/gifting.md`

---

## Third external review, 13 Nov 2026

Checked against the actual files, not just the prose. No code was written.

1. **"Add a one-line in-UI disclosure: Demo tokens. Not real shares."** ACCEPTED BY THE USER. The reviewer is correct that hiding the machinery and hiding that this is a demo are two different things, and that a plain line uses no banned words. It is materially different from the testnet badge and issuer notice rejected in decision 55, and those stay rejected. The deployed link is public and shows NVDAc and MSTRc as holdings, so without this line the build's honesty depends on a visitor opening the README. Raised to the user rather than decided unilaterally, because decision 55 was the user's instruction. The user approved. Recorded as decision 57. Wording changed to "Demo stocks. Not real shares." so it matches the vocabulary the rest of the app uses. ACTION TAKEN.

2. **"The reason to copy map is context-blind and will show wrong sentences."** TRUE. Confirmed in the files. `checkTransfer` returned a sentence worded by transfer role. On create `from` is the user; on claim `from` is the escrow. So a claim refused because the escrow was the blocked sender would tell the recipient "You can't send this stock right now." That is wrong in exactly the edge cases the plan claims to handle. Fixed by removing sentences from the contracts: the gate returns a `Refusal` code and `canClaim` returns a `ClaimCode`. Two decode tables, one per screen. `createGift` reverts with `TransferNotAllowed(uint8)`. ACTION TAKEN. This was the most valuable point in the review.

3. **"No zero-address checks in constructors."** TRUE, and the two cases are not the same. If the escrow's gate address is zero, `createGift`, `claimGift` and `canClaim` all revert opaquely, because nothing wraps that call. If the gate's registry address is zero, the try/catch catches it and the gate returns Unverified, so it fails closed and looks correct while being permanently broken. The second is the worse one, because it is silent. Added `require` to both constructors so a misconfigured deploy is loud at deploy time instead of quiet at runtime. ACTION TAKEN.

4. **"Policy 0 as always-allow is load-bearing and unverified."** WRONG THAT IT IS UNVERIFIED. Policy 0 was read on the real Sepolia registry on 13 Nov 2026 for two accounts and returned true, and Base documents it as ALWAYS_ALLOW. Added a one-line pre-flight recheck before token deployment anyway, because it is cheap and the failure mode would be total. ACTION TAKEN as a recheck, not a new question.

5. **"Make the gift card exportable as an image so the meme can circulate."** REJECTED as scope. A save button is not a share button, so it is a smaller ask than last time, but it is still a new dependency and a new UI surface for zero functional gain to 1.4. The reviewer's own fallback is the right one: do not overclaim the meme layer. The card carries the track. The demo opens and closes on it. ACTION TAKEN as positioning only, feature REJECTED.

6. **Minor points.** All valid and fixed except one:
   - The sender cannot preempt a refund before expiry. Now stated in Flow 3 as a deliberate choice, with the reason: an early exit needs either a gate check on the refund path, which is a second stranding path, or no check, which lets a sender pull back a claimable gift.
   - Status-name reasons are gone, because the codes replaced them. The Claim table maps NotAvailable to one sentence.
   - `eligibilityGate` is now `immutable`. ACCEPTED.
   - README now says `getGiftsBy*` are debug helpers. ACCEPTED, then REVERSED on 14 Nov 2026 by Finding B. They are now the read path, backed by per-user index arrays, and the README says so.
   - "Trim one or two test fixtures to recover the timeline." REJECTED. The fixtures are short contracts and they test real failure modes. Removing them saves hours and weakens the strongest part of the plan. No timeline risk.

### Files touched in this pass

- `00-plan/COMPLETE-BUILD-GUIDE.md`
- `00-plan/decision-log.md`
- `01-foundation/data-model.md`
- `02-ui/screens-list.md`
- `02-ui/interface-walkthrough.md`
- `03-features/gating-eligibility.md`
- `03-features/refunds-expiry.md`
- `04-tokens/testnet-vs-mainnet.md`
- `04-tokens/b20-technical-facts.md`
- `03-features/gifting.md`

---

## Onchain re-verification, 14 Nov 2026

Read-only `eth_call` and `eth_getLogs` against `https://sepolia.base.org`, plus Base's `IPolicyRegistry` reference. Three findings, two of which changed the design. No code written.

**Finding A: `isAuthorized` never reverts, and an unknown BLOCKLIST authorizes everyone.** Base's reference says so verbatim, and the reads confirm it. Ids 1, 5, 999, 123456789 and 4294967295 all returned true while `policyExists` returned false for 1, 5 and 999. An unknown id that decodes to BLOCKLIST is an empty set, and an empty blocklist blocks nobody. Two consequences. First, the gate's fail-closed catch cannot be triggered by the registry, only by an unreadable token or a wrong registry address. The plan said otherwise and now says the truth. Second, and worse, a wrong policy id fails open and fails silently. The refusal demo would quietly become a success demo. `policyExists` and `isAuthorized(id, demoRecipient) == false` are now hard assertions in the Phase 4 deploy script, not confirmations. **This is the single largest unverified risk in the build, because we have never once seen this registry return false.**

**Finding B: the public Sepolia RPC caps `eth_getLogs` at a 200-block range.** Measured, error `-32614`. A pinned 200-block window succeeded and returned 2689 logs. At roughly 2 second blocks that is about six and a half minutes of history per request. The plan's read path, building gift lists from event logs, would need hundreds of sequential requests on every page load. It does not work. **This reverses a decision I adopted yesterday on a reviewer's advice without testing it.** The read path is now two per-user index arrays in `GiftEscrow`, `sentGiftIds` and `receivedGiftIds`, appended on create, read with one `eth_call` and expanded with a `getGift` multicall. The old full-scan loop over every gift is gone too, since it was unbounded in total contract usage rather than in one user's activity. Events are still emitted for every state change. They are the audit trail and the demo proof, not the list source.

**Finding C: policy 0 re-confirmed.** `isAuthorized(0, admin)` returned true again today. Policies 2 through 12 all returned true for a test address. `policyExists(0)` and `policyExists(2)` true, `policyExists(1)` false. Selectors re-confirmed from Base's reference: `createPolicy` `0xca5d55f6`, `createPolicyWithAccounts` `0xa2d3044f`, `updateBlocklist` `0x5c4e51b8`, `isAuthorized` `0x55a1179e`, `policyExists` `0x330f5637`, `policyAdmin` `0x09dd0a47`. Registry errors recorded: `PolicyNotFound` `0x720caa4f`, `Unauthorized` `0x82b42900`, `IncompatiblePolicyType` `0xf1011ef5`, `ZeroAddress` `0xd92e233d`.

**Finding D: NVDAc's display multiplier is not 1e18.** Measured on mainnet 14 Nov 2026, selector `0xa60bf13d`: NVDAc returns `0x0de29ff478c03149` = 1.00053793957637e18. MSTRc, AAPLc, TSLAc and CRWVc all return exactly 1e18. This contradicted Fact 4 in `b20-technical-facts.md`, which claimed none of our five tokens has a non-1 multiplier. Worse, it contradicted our own decision log entry from 13 Nov, which had already recorded NVDAc at about 1.00053793. I wrote a claim into the facts file that my own log had already disproven, and neither review caught it. Fact 4 is corrected with a measurement table. Two build consequences: the frontend must read `uiMultiplier()` live per token and never assume 1e18, and `TestStockToken` gains a deployer-only `setUiMultiplier` so at least one Sepolia token carries a non-1 multiplier. Without that, every local test passes with a hardcoded-1e18 frontend and the bug only surfaces against a real token. Phase 4 now asserts the conversion against a non-1 multiplier before the demo.

One process note. I encoded `isAuthorized(uint64,address)` incorrectly on the first attempt, padding the uint64 to 8 bytes instead of a full 32-byte word, and got an execution revert. The registry was fine. My call was wrong. uint64 still occupies a whole word in ABI encoding. Corrected and re-run.

### Files touched in this pass

- `04-tokens/b20-technical-facts.md` (Facts 9, 10, 11 added, Fact 4 corrected)
- `00-plan/COMPLETE-BUILD-GUIDE.md` (read path, index arrays, fail-closed scope, Phase 4 hard gates, conversion formula, TestStockToken setUiMultiplier)
- `00-plan/decision-log.md`
- `01-foundation/contracts-list.md`
- `03-features/gating-eligibility.md`
- `04-tokens/testnet-vs-mainnet.md`
- `04-tokens/supported-stocks.md`

---

## Phase 1 build, 14 Nov 2026

The user gave the explicit go-ahead ("Yes, start Phase 1"). Phase 1 executed the same day. First code in the project.

**What was built**

- Git repo initialized at `stocksmaxxing-build/`. `.gitignore` covers node_modules, .env, artifacts, cache, .next.
- Hardhat 2.29.2 project in `contracts/`, JavaScript, Solidity 0.8.20, optimizer 200 runs. `@nomicfoundation/hardhat-toolbox@hh2` (the `latest` tag is Hardhat 3 only and does not work with Hardhat 2; pinned the hh2 line). `@openzeppelin/contracts` v5. `dotenv`.
- `hardhat.config.js` has two networks: `hardhat` and `baseSepolia` (chain 84532, `https://sepolia.base.org`, key from `.env`). No mainnet entry exists, per the testnet-only rule.
- Contracts: `EligibilityGate.sol`, `GiftEscrow.sol`, interfaces `IB20Policy.sol`, `IPolicyRegistry.sol`, `IERC20Metadata.sol`, fixtures `TestStockToken.sol`, `StricterTestToken.sol`, `FrozenTestToken.sol`, `MockPolicyRegistry.sol`. No local IERC20, per the plan.
- 21 files compile. **67 unit tests pass**, covering create, claim, refuse, refund, expire, cancel, all three scopes, pause, fail closed, the race, both bounded-failure fixtures, the index arrays, message byte limits including emoji, and every edge case in Step 1.8.
- Step 1.3 build-time verification done against Base's live docs: `PausableFeature { TRANSFER /* bit 0 */, MINT, BURN, SEIZE }`, so `isPaused(0)` is transfer. The three scope constants match the plan byte for byte. Recorded as Fact 12, with two Denim-era notes (bit-63 invert flag, InvalidReceiver) that do not change the build.
- Selectors recomputed from the compiled signatures and matched against the recorded values: `policyId(bytes32)` `0xdb3de624`, `isPaused(uint8)` `0xbc61e733`, `uiMultiplier()` `0xa60bf13d`, `isAuthorized(uint64,address)` `0x55a1179e`, `PolicyForbids(bytes32,uint64)` `0xa43fec12`, `ContractPaused(uint8)` `0xfd8c4245`. All six match.

**Finding E: try/catch does not fail closed on a codeless address. Caught by a unit test, fixed, verified.**

The gate's fail-closed design said any revert while reading the token or registry is caught and returned as Unverified. A test calling `checkTransfer` with a codeless token address failed: the call reverted with "function returned an unexpected amount of data" instead of returning (false, Unverified). The reason is Solidity semantics: a call to an address with no code succeeds with empty return data, the ABI decode then fails inside the caller, and that failure escapes the catch. The documented fail-closed path was broken in exactly the case it existed for. Fix: explicit `code.length == 0` checks on both the token and the registry before the try/catch, returning Unverified. The catch clauses remain for contracts that exist but revert. Guide, gating doc and Fact 9 all corrected.

**Finding F: refusalReason stores the mapped ClaimCode, not the raw gate code. Clarification, not a change.**

The guide's claimGift spec said `refusalReason = code` where code came from checkTransfer, but section 5 says the sender decodes a refusal with the Claim table. The two code systems overlap on 1 to 4 with different meanings: gate 2 is SenderBlocked, ClaimCode 2 is NotYetUnlocked. Storing the raw gate code would have mislabeled every refusal in the UI. The only consistent reading, and the one implemented: the escrow maps gate codes 1 to 6 to ClaimCode 5 to 10 with an explicit switch, and `refusalReason` and `GiftRefused` both carry the mapped value. `TransferNotAllowed` on create still carries the raw gate code, because the Send table decodes gate codes. Guide section 4 and data-model.md made explicit.

**Structure clarification.** The guide's Step 1.1 lists `test/` and `scripts/` as root folders, but Hardhat requires them inside the project root. They live at `contracts/test/` and `contracts/scripts/`. No empty root-level folders were created.

**Repo layout as built**

```
stocksmaxxing-build/
  .gitignore
  00-plan/ ... 04-tokens/          (plan files, unchanged location)
  contracts/                        (Hardhat project root)
    hardhat.config.js
    .env.example
    contracts/
      EligibilityGate.sol
      GiftEscrow.sol
      interfaces/{IB20Policy,IPolicyRegistry,IERC20Metadata}.sol
      test/{TestStockToken,StricterTestToken,FrozenTestToken,MockPolicyRegistry}.sol
    test/{EligibilityGate,GiftEscrow}.test.js
    scripts/                        (Phase 2)
```

**Not done yet, in order:** Phase 2 deploy script and flow tests on a local node. The git identity is a local placeholder ("stocksmaxxing"); the user may want their own name and email on commits before the repo goes public. The sentence-level decode-table tests from Step 1.8 need the frontend and are deferred to Phase 3, where the tables actually live; Phase 1 tests the contract-side half, that the right code reaches the right screen.

---

## Phase 2 build, 14 Nov 2026

The user gave the go-ahead the same day. Phase 2 executed and passed on the first full run.

**What was built**

- `scripts/deploy.js`: deploys MockPolicyRegistry, EligibilityGate, GiftEscrow and one TestStockToken on a local chain and logs every address. Guarded to refuse any network other than `hardhat` or `localhost`, so it can never be pointed at Sepolia by accident. Sepolia deployment is a separate Phase 4 script with the four hard gates. Also exports `deployLocal()` so all three scripts deploy the identical stack.
- `scripts/test-flow.js` (Step 2.2): the full demo story in real transactions. Mint, approve, create, claim, create again, admin-block the recipient, refused claim, refund, final ledger. **27 of 27 checks passed**, including: `claimGift` returns false without reverting on refusal, `GiftRefused` carries mapped ClaimCode 5, `refusalReason` stores 5, tokens do not move on refusal, and total supply is unchanged at the end, proving the product mints and burns nothing.
- `scripts/test-expiry-cancel.js` (Step 2.3): expiry and cancel beats. **17 of 17 checks passed**, including: claim before unlock reverts `NotUnlocked`, refund before expiry reverts `NotRefundable`, a Pending gift past expiry is still status Pending onchain (expiry is a date, not a status), `canClaim` reports code 3, the refund then happens in ONE transaction, cancel works before unlock, cancel after unlock reverts `UnlockPassed` and leaves the gift untouched, and the recipient can claim the gift the sender failed to cancel, which is exactly why the cancel window closes.
- Regression: all 67 unit tests still pass after the Phase 2 additions.

**No findings.** Nothing in the plan contradicted reality this time. Both scripts run against the in-process Hardhat network with real time manipulation, no simulated playback. The scripts double as the assertion harness the Phase 2 deliverable requires.

**Deliverable met:** full flow working on a local network, all edge cases asserted, balances verified before and after every step. Phase 3 (UI) is next and needs the user's WalletConnect project id only at the point of connecting a real wallet; everything else can be built against the local chain first.

---

## Tooling decisions, 14 Nov 2026

The user asked me to research their preferred tools before any UI work: the 58-gate slop test, impeccable, juliobsz/skills (/awwwards and /jury), brag, Magic MCP (21st.dev), Strix, and the component libraries shadcn/ui, Radix, Chakra and MUI. Research done the same day. The user then decided:

- **58-gate slop test: ADOPTED as the mandatory QA gate.** Local copy at `C:\Users\USER\.agents\skills\hallmark\references\slop-test.md` (it is the hallmark skill's reference file, used standalone). Every design handover must be run against all 58 gates plus the six-axis pre-critique, and the result reported per gate group. All answers must be "no".
- **impeccable (pbakaus/impeccable): INSTALLED 14 Nov.** `npx impeccable install --scope=project --providers=opencode` succeeded in `stocksmaxxing-build/` despite the npm install-script block. Installed: `.opencode/skills/impeccable/` (SKILL.md, reference, scripts), `.opencode/commands/impeccable.md`, and the Windows engine binary v0.1.23 at `.opencode/skills/impeccable/scripts/bin/windows-x64/impeccable.exe` (verified runnable). Its 62-rule deterministic detector is the machine check on top of the 58-gate human checklist. Next step owed: `/impeccable init` inside the agent session to write PRODUCT.md, once the design direction is approved and Phase 3 setup begins. Per its docs, `.impeccable/` runtime state needs .gitignore entries at init time.
- **juliobsz /jury: PARKED, approved in principle.** Will score the finished site like an Awwwards jury, after Phase 3, when a real page exists. Needs Playwright and Node 22.20+. /awwwards was NOT adopted: it builds showcase landing pages and would impose its own structure on a four-screen app.
- **brag: PARKED.** Not a design tool. Useful after Phase 5 to draft the hackathon submission write-up from git history.
- **Strix: PARKED.** Optional AI pentest pass over contracts and frontend before Phase 4. Heavy: needs Docker running plus an LLM API key. User decides later.
- **Magic MCP (21st.dev): SKIPPED.** Pulls catalog components used by thousands of sites, which is the fastest route back to the generic look the user rejected.
- **Radix UI + shadcn/ui: ADOPTED (user decision).** I advised against shadcn (its default look is a recognized AI tell, and it forces Tailwind into a stack planned without it), but the user decided to use both. Consequence for Phase 3: the frontend gets Tailwind + shadcn CLI + Radix primitives; shadcn components are used as accessible plumbing (dialog, focus states, etc.) and MUST be re-themed with our design tokens so nothing ships looking default. Chakra and MUI rejected. The guide's "six hand-built shared components" plan will be rewritten at Phase 3 start to map onto shadcn/Radix equivalents. Open item: shadcn CLI prefers TypeScript; our stack decision is JavaScript. Resolve at Phase 3 setup (shadcn supports JS, but the exact path must be verified before scaffolding).

**Design direction: HYBRID "paper brutalism" APPROVED by the user, 14 Nov. SUPERSEDED the same day by the v5 approval in the Design direction iteration section below.** Neo-brutalist skeleton (thick ink borders, hard shadows, sharp corners, press-down buttons) on scrapbook skin (manila paper #f1e7cf, ink #1c1917, one vermilion accent #b93a21; deliberate fixed tilts and staggered spacing; ink stamps instead of colored pills; Alfa Slab One display + Courier Prime body/typewriter). Mockup v2 rebuilt in `02-ui/mockup-home.html`. QA run same day: impeccable detector first flagged `cream-palette` (the initial #f5efe3 paper was the default AI cream); fixed by shifting to a deliberate manila tone; detector now reports zero anti-patterns. Remaining advisories are intentional and documented: hard-offset-shadow (the approved brutalist direction) and repeating-stripes-gradient (one sticker's stripes). 58-gate slop test run manually: all applicable gates pass, including gate 24 (stamp padding moved onto the 4px scale) and gate 51 (overflow-wrap added to display text). Guide section 5 design spec still shows the OLD neo-brutalist spec and must be rewritten to paper brutalism once the user approves mockup v2 visually.

---

## Design direction iteration, 14 Nov 2026

1. **The v3 candidate set was rejected by the user.** v3a sticker pack, v3b trading card dark and v3c bold poster all passed QA (detector exit 0, manual 58-gate pass, screenshot inspection) and were presented side by side. The user said none matched the picture in their head: wrong typography, wrong backgrounds (the dark and the white), wrong colors. FINDING.

2. **The user supplied a reference screenshot for vibe, not imitation.** An agent spending-account landing page on the NEAR testnet. Inspected, not copied: one rounded friendly type family used at several weights instead of a showy display face; warm tan field; off-white cards with ink outlines, hard offset shadows and rounded corners, reading as flat cartoon stickers; marigold for actions, mint for positive states, red-orange only as an underline and small marks; lowercase bold labels; dashed rules; pill chips with tiny shadows. Flat vector cartoon grammar, no paper-craft texture anywhere. FINDING.

3. **This resolves the v2 rejection correctly.** v2 was rejected for scrapbook textures (tape, stamps, manila craft, typewriter), not for the warm palette. The v4 chrome is flat cartoon vector, which is the right stage for the Phase 5 cartoon artwork: artwork and chrome will share one visual language instead of fighting. FINDING.

4. **v4 "cartoon sticker" mockup built** at `02-ui/mockup-home-v4.html`. Baloo 2 display plus Nunito body. Tokens: sand-tan field, off-white surface, ink, marigold, mint, coral. Sticker cards with 3px ink outline, 5px hard offset shadow, 18px radius, fixed tilts. Lowercase kickers and status chips. Dashed meta rules inside gift cards. The detector caught two real issues on the first pass: wide letter-spacing on the lowercase preview banner (fixed to 0.5px, wide tracking belongs to short uppercase labels only) and `cream-palette` on the first field color #ece4d2, which sits in the reflex-cream band (fixed by moving to a deliberate sand #efe3c6 with saturation above that band). Detector exit 0 after both fixes. Manual 58-gate pass clean. STATUS: REJECTED, see item 5.

5. **v4 rejected as derivative.** The user's words: I "only stole krypt stuff", and the reference image was a picture of the vibe they like, not a spec for this product. Fair. v4 reused the reference's palette and its components (marigold, mint, coral, dashed receipt rules, pill chips, diagonal sticker shadows) instead of designing an original language for Stocks Maxxing. FINDING. Rule for v5 onward: the reference contributes only the feeling (rounded friendly type, flat cartoon shapes, harmonious limited palette, room for custom characters). Palette, shapes and motifs must be invented for this product.

6. **v5 "gift shop" APPROVED AND LOCKED, 14 Nov 2026.** The user reviewed the rendered mockup and said "ok lock it". v5 is the design direction of record: apricot field #fcd9b8, teal #0a6e68 as the shop and action colour, amber #ffb703 waiting, cherry #e4572e graphics only plus cherry-dark #c9401f for refused, cocoa ink #33221d on warm white #fffaf3; Fredoka display plus Nunito body; round medallions as the Phase 5 character slots; toy-key buttons with hard bottom edges; tilted sticker badges; one scalloped awning; four fixed confetti marks; no texture anywhere. Mockup of record `02-ui/mockup-home-v5.html`. Guide section 6 rewritten the same day to the full v5 spec. This supersedes the v2 hybrid approval and drops v3a, v3b, v3c and v4. QA stack locked with the direction: impeccable detector plus manual 58-gate slop test plus Playwright self-inspection on every design handoff, with the user's eyes as the final gate; /jury parked until a real page exists after Phase 3; Magic MCP stays skipped; Strix and brag parked. Detector advisories waived in writing: hard bottom-edge shadows (toy-key direction) and the awning repeat-gradient (shop motif).

---

## Phase 3 kickoff, foundation and Home, 14 Nov 2026

The user approved Phase 3 with a one-page-at-a-time rhythm: build one page, QA it, report it, and wait for their examination before starting the next. Checkpoint 0 (foundation) and page 1 (Home) were built the same day.

1. **Rhythm.** One page at a time, each reported and examined before the next. Pages in order: foundation, Home, Send Gift, Inbox, Claim modal, then a local end-to-end story pass. APPROVED.

2. **Scaffold verification closes open question 7.** The `frontend/` folder was inspected at kickoff and matches stock create-next-app App Router output (stock scripts, stock structure, no foreign code). Per the adopted resolution we built into it in place, and its contents are committed from checkpoint 0 on. CLOSED.

3. **Five tooling findings from checkpoint 0.** FINDING.
   - shadcn CLI 4.23 works on our JavaScript stack when initialised with `-b radix`; `components.json` carries `"tsx": false` and style `radix-nova`. The open item from the tooling decisions is resolved.
   - Tailwind v4 is CSS-first. There is no tailwind.config file; `@tailwindcss/postcss` plus `@import "tailwindcss"` in `app/globals.css` is the whole setup.
   - next/font's build-time Google Fonts fetch failed on this machine's flaky network and broke dev compiles. Fredoka and Nunito now load through a runtime `<link>` with preconnects in `app/layout.js`.
   - RainbowKit's Base Account connector optionally imports `@x402` payment modules that are not in the installed tree, which surfaced as dev compile errors. `next.config.mjs` stubs the scope with `config.resolve.alias["@x402"] = false`. We never use x402 payments.
   - npm on this machine blocks install scripts, so wallet-connector postinstalls never run. The resulting `@react-native-async-storage/async-storage` and `pino-pretty` module-not-found warnings, and the webpack cache ENOENT lines on Windows, are benign: pages compile and serve.

4. **Checkpoint 0 committed as 678d1f3.** Tokens, fonts, Providers, DisclosureFooter, the toy-key Button variants, and the shadcn and Tailwind v4 plumbing.

5. **Dev-only preview parameter.** `?as=0x<addr>` reads real chain data for that address without a wallet extension, so every page is examinable and screenshotable before any wallet exists. Active only when `NODE_ENV !== "production"`. Actions are disabled in preview and a dashed "Preview mode" note is shown. ADOPTED.

6. **Gate 16 ruling: success is silent.** A confirmed write refetches the lists, and the lists show the new state. Toasts fire only for refusals and for write errors, because those are the outcomes the lists cannot explain on their own. ADOPTED.

7. **The awning scallop is an SVG mask, not a gradient.** The live element-level detector flagged the original CSS radial-gradient scallop as `ai-color-palette`. The motif stays; the implementation changed to a solid teal bar cut by an inline SVG mask repeat, with the display colour kept in `var(--teal)` so gate 48 still holds. Source and live detector scans are exit 0 after the change. The v5 awning-gradient waiver recorded in the design iteration section is moot; the hard bottom-edge shadow waiver remains. ADOPTED.

8. **Home built and QA'd.** `app/page.js` reads balances in one multicall with live `uiMultiplier` per token, reads both gift lists from the indexed view calls, expands them with a `getGift` multicall, and reads `canClaim` per incoming gift and `blockedAddresses` for the decode tables. Writes: claim, refund, cancel. QA: impeccable detector exit 0 on source, components and the live page; manual 58-gate sweep run with fixes applied (CSS stamp comment, disconnect hover/active/disabled, toast padding on scale, underline offset, aria-hidden on the decorative toast dot, silent success); desktop 1280px and mobile 375px full-page screenshots inspected, mobile capture exactly 375px wide so no horizontal scroll. Local story seeded by `contracts/scripts/seed-local.js`: one claimed gift, one waiting gift with Cancel, one claimable incoming, one locked incoming with its unlock note, one refused gift with Refund, and a zero-balance tile. The seed writes `frontend/.env.local` and is a development tool, never part of the product and never pointed at Sepolia. Reported to the user, approved on 14 Nov 2026 with one change request, the medallion nudge in item 10. Committed as 622ad84, with the nudge following in the next commit.

9. **/impeccable init done.** PRODUCT.md written at the repo root and approved by the user in one confirmation round, 14 Nov 2026. It records users, purpose, positioning, operating context, constraints, brand voice, evidence and absences; the visual world stays out of it by design and remains locked at v5 in the plan files. The buildPath question went unanswered, so nothing was recorded in `.impeccable/config.json` and this session proceeds code-first, unstored. Live mode is not configured; it sets itself up the first time `/impeccable live` runs, and the locked QA stack does not use it.

10. **The medallion nudge, raised by the user at Home examination, 14 Nov 2026.** The user approved Home and asked for a microinteraction on the round medallions rather than on the Send key, because the medallions read as diagrams of coins and should behave like objects. ADOPTED as a one-shot fixed-value keyframe, `medal-nudge`, 380ms, rotating -4deg then 2.5deg then back to rest with a 2px lift mid-flight, triggered by `.tile:hover` and `.tile:focus-within`, scoped to the shelf tiles only. Reasoning of record: the medallion is the object on the shelf and the Phase 5 character slot, so its motion must say "this is a thing", while "click me" stays the Send key's job alone; rejected alternatives were a 3D coin flip (breaks the flat vector stage), a scale pop (the default dashboard tell, and it reads as clickable), a continuous bob (five fidgeting coins is the dizzy screen we ruled out), a gloss sweep (a gradient tell, and this coin is a toy not premium metal), and a letter bounce (animating the placeholder teaches the wrong habit; the container owns the motion so the character art inherits it). No loop, no held state, ends exactly at rest so nothing snaps. Touch devices never see it and lose nothing, because the motion carries no information. The existing reduced-motion block zeroes its duration. Verified with a mid-animation hover capture, `02-ui/shoot-nudge.js`; live detector exit 0 after the change. Whether the gift-row medallions inherit the same nudge is deferred to the Inbox page, where those rows are built.

40. **External inspection answered: four claims already satisfied by the deployed build, five fixes run, 16 Nov 2026.** The user pasted two outside reviews (a spec audit and a screenshot audit). Every claim was verified against the deployed code before acting. ALREADY TRUE, no action: (a) the reviews' headline must-fix, a refusal code space bug where ReceiverBlocked would decode as Expired, does not exist in the build; GiftEscrow's ClaimCode enum maps the gate's Refusal values 5-10 through an explicit switch (_toClaimCode), claimGift stores and canClaim returns the mapped code, the frontend claimSentence table matches, and step 4.6 proved it live with stored reason 7 ReceiverBlocked; (b) the disclosure footer "Demo stocks. Not real shares." is in the root layout via DisclosureFooter and renders on every screen, the reviewer's screenshot was cropped; (c) the zero-registry constructor test already lives in EligibilityGate.test.js; (d) uiMultiplier and isPaused are confirmed more strongly than requested, verify-sepolia.js calls both live against the real deployed tokens and NVDAc's multiplier is set to the real mainnet value and read back. FIXES RUN, user approved all five: refund wording softened to "may be able to" in the inbox refusal sentence and the sent-page expired sentence, because an issuer block on the holder can still fail the refund transfer and the caveat is disclosed elsewhere; guide §1 pointer renamed to "the note on testnet in section 14" to match §14's actual title; timeline corrected to 23 days inclusive with 3 buffer days; the returned badge became a solid ink pill (.badge-returned, surface text) as a settled final state while cancelled and expired keep the quiet outlined badge-muted, applied through the single STATUS map in lib/format.js so all screens inherit it, an approved variation of locked design v5; step 5.4 gained the two video constraints of record, the gift card is the first and last frame, and the substitution sentence (real registry, ours-only tokens, never claim Coinbase blocked anyone) is spoken within the first 20 seconds, with the script itself still written by the user only. APPROVED.

39. **TestFaucet is live on Base Sepolia and proven end to end; the box respects the token blocklist even through the faucet, 16 Nov 2026.** Executed under decision 36. Deployed at `0x5CCeA7811349d19C6d6c1C26bef46b415B6b1d20` via `contracts/scripts/deploy-faucet-sepolia.js`, then stocked with 40 shares of each of the five tokens by the shop using the tokens' deployer-only mint (same act as the original seed; the faucet itself mints nothing): mint txs `0xc288ed69...` NVDAc, `0x529706ca...` MSTRc, `0xb5d9c098...` AAPLc, `0x27b1628d...` TSLAc, `0xfdfffd96...` CRWVc; box balances verified at 40 each; address recorded in gitignored `contracts/.sepolia.json` and committed `frontend/env/sepolia.env`. Drip 2 shares, cooldown one day. FINDING, the blocked-wallet path: STRANGER's `canDrip` returned true (it only checks the cooldown), but `dripAll` reverted with data `0xa43fec12...` decoding to `PolicyForbids(TRANSFER_RECEIVER scope 0x8a4b..., 206)`: CRWVc's live receiver blocklist catches the stranger even when the sender is the faucet box. Fail-closed is correct and the token's own policy governs every transfer, faucet included; the cost is that a blocked wallet pressing the button gets the generic error line instead of a drip. Accepted for a testnet demo tool; the README must say the button can refuse a blocked wallet. PROOF, the clean path with FRIEND (not blocked): `dripAll` mined status 1, tx `0x5c2be7cc9c31fe804efc3e133e42650ae9fc8dc63f7741e745db6521e43687cf`; all five balances moved exactly +2 (NVDA 1→3, MSTR 3→5, AAPL 2→4, TSLA 0→2, CRWV 2→4); an immediate second `dripAll` reverted with `0x5a997526` = `NotReady(uint256)`; `canDrip` then returned false with readyAt 17 Nov 2026 18:24 local, matching the one-day cooldown. UI wiring in the same pass: `components/GetDemoStocks.jsx` renders only inside the two empty states (Home empty shelf, Inbox empty waiting list), reads `canDrip` live for all five tokens so the closed-tap label names the real reopen day instead of guessing, calls `dripAll` on press, and refetches the balances map on success; `lib/chain.js` gained `faucetAddress`, `lib/abi.js` gained `testFaucetAbi`, `lib/useStockBalances.js` now carries `refetch` on the map under a key no symbol can take. FINDING.

38. **Interim character art wired: the style B set fills all four medallion slots through lib/tokenImages.js, final direction still open, 16 Nov 2026.** With the final art direction still undecided (iterated style D through the trace pipeline, certificate set C, or no characters at all), the user chose style B "for now, to have something" so the product shows characters today. Wiring: StockTile, GiftRow, EnvelopeCard and the send picker all read one map in lib/tokenImages.js and render the svg from public/art; unknown tokens keep the letter fallback; a new .medal img rule fills the medallion edge to edge, and the svg's own coin band is the only inner ring so the div's ink border stays the outer ring. The medallion nudge is inherited by the art for free, as decision 10 intended. Swapping the final set later means replacing five files and nothing else. The temporary preview page stays for comparing candidates. APPROVED as interim.

36. **TestFaucet approved as contract number three, 16 Nov 2026.** A testnet-only drip contract so any connected wallet can test the product without hand funding. Rules as approved: it holds the five tokens and mints nothing; the shop wallet refills it; any address can drip a small fixed amount of each token once per cooldown; it never holds or sends ETH; only the shop can refill or withdraw. UI surface is exactly one button on the empty shelf card and the same button on the empty inbox card, with one plain sentence each. No faucet page, no nav entry. This reopens decision 4 ("Two contracts. Nothing else.") and supersedes it for the faucet only; the product contracts remain two. APPROVED.

37. **Artwork direction is generated raster traced to flat vector, style D, look iterated before any implementation, 16 Nov 2026.** The user rejected the hand-drawn SVG sets A and B as childish and chose the generated direction D, ruling that the current D draft is not drawn accurately and the look must be worked on before it touches the UI. Agreed pipeline: free pollinations model paints a raster draft on white; the draft is centre-cropped to drop the service watermark; imagetracerjs plus jimp posterize it into flat shapes locked to the shop palette (frontend/scripts/trace-art.js); the traced character is composited inside the coin badge frame. Two findings drove this: the paid image credits are empty, and the free model alone outputs soft gradients and a corner watermark, never flat vector. Styles A, B, C survive only as references on the temporary preview page. APPROVED.

35. **Step 4.6 passed on live Base Sepolia: the full send, claim, refuse, refund, cancel and expiry circle, driven through the real UI by the user's own wallet, 16 Nov 2026.** The user imported FRIEND into a desktop MetaMask and drove every FRIEND action in the real UI at localhost:3000; the shop and stranger sides ran through the new helper contracts/scripts/s46.js (committed e43ae6e). Every move below is a mined transaction, and the whole event history of the escrow was re-read from the chain in 200-block chunks (the public RPC caps eth_getLogs at 200 blocks per call) to capture the user's UI-side hashes too. Move 0, setup top-up so the refusal path was testable from the user's side: shop sent FRIEND 2 CRWVc, tx 0x894676c372ca4f85ea6b97fe12ebfd1952d4e5b8c383cb3948c1f535759151ec. Move 1, send and claim: user sent gift 6 (NVDAc 0.99946234, message "ok sending yu funds for lunch") from the UI, create tx 0x9613f0a7ed5981513ed92f49adc1d1c5ac4c418e6609a42870202d0baf692953; shop claimed, tx 0x57ee6c4737675ddbeb2b5fc67224626498b7947c28ad22435ed95455ce58682c; balances moved exactly, FRIEND NVDA 2 to 1.00053766, shop 18 to 18.99946234. Move 2, refuse: user sent gift 7 (CRWVc 1) to the blocked stranger from the UI, create tx 0xe880ce7bb7660b8a23a961ba654fe6c91771882842754f2d6ea305cf8ad7c209; stranger's claim mined as a SUCCESSFUL transaction that flips the gift to Refused with reason 7 ReceiverBlocked, tx 0x7eb9eae1e2a170a8446b400cf9564009ff15139d36ad3d571341d987f06ee26d. Move 3, refund: user pressed refund in the UI, tx 0x83868aff76961856584d20fd7a845124bc9f9c70e2eaa2e7305fa3b7640ba470, CRWVc back to FRIEND at 2.00000001. Move 4, cancel: user cancelled the seeded locked gift 4 (AAPLc) from the UI ahead of plan order, tx 0xbef9f0e909a65f39d8d0c961f8b3cf4dda8fb15e16cb60be556b2ebe5bc7b498, AAPL back to FRIEND at 2.0. Move 5, expiry: script created gift 8 (MSTRc 1, unlock +60s, expiry +300s) after an explicit approve (the shop's seeded MSTRc allowance was spent, tx 0x8114cc28c4bf3d2c07021e51578de18f3a08488fdb512bf399a5eba681c31628), create tx 0xcf8cf9053e379745ee580fd8e505242eb4476f9dbe2d474cd6b76926e4470baa; after expiry the shop refunded in one transaction, tx 0x07aa54aaa5573b2fc3a6771f4e02bb380dd39534971f1985c0c8e96ae4e8095f, shop MSTRc back to exactly 10.0. The blocking criterion was also read live and explained to the user: CRWVc's receiver scope points at registry policy 206, a BLOCKLIST created by the shop wallet on Base's real PolicyRegistry with exactly one member, the stranger; isAuthorized(206, stranger) false, true for shop and friend, policyAdmin is the shop; every other token and scope uses policy 0, the allow-everyone sentinel. Two findings, both my script's fault and both proof the contracts fail closed as designed: calling createGift with swapped arguments made the escrow treat a wallet address as the token, and the gate returned Unverified (TransferNotAllowed code 6) because the address has no code, exactly per its documented Fact 9; and the first expiry-create attempt hit ERC20InsufficientAllowance because the shop's seeded MSTRc approval was consumed by gift 2, which the UI never hits because it approves before sending. One record-keeping note: my log-scan interface guessed a message field in GiftCreated that the real event does not have, so create events parsed as UNPARSED; they are identified by order and the mapping is validated because gift 8's create hash matches the known script transaction. Final ledger: 1 Claimed, 2 Pending (locked to Nov 18), 3 Pending, 4 Cancelled, 5 Refused, 6 Claimed, 7 Refunded, 8 Refunded. Next: phase 5 ordering, artwork and diagrams before or around the Vercel deploy.

34. **WalletConnect QR crash fixed with an npm override pinning qr to 0.5.5, 16 Nov 2026.** Clicking WalletConnect in the connect dialog crashed the page with `RangeError: invalid border=0`. Root cause, fully traced: RainbowKit 2.2.11 pins cuer exactly at 0.0.3 (Aug 2025), whose QrCode calls `encodeQR(value, 'raw', { border: 0, ... })`; cuer's loose `qr: ~0` dependency let npm pull qr 0.7.2 (Sep 2026), which added a strict border validation that throws on any border <= 0, with a source comment saying borderless consumers should request border 1 and slice. qr 0.6.0 (Apr 2026) introduced the change, so any fresh install after that date breaks cuer 0.0.3. The forward fix cuer 0.0.4 (Oct 2026) exists but RainbowKit's exact pin blocks it, so the chosen fix is `"overrides": { "qr": "0.5.5" }` in frontend/package.json, restoring the last qr line cuer 0.0.3 was tested against. `npm ls qr --all` proved the only dependency path is rainbowkit→cuer→qr, so the global pin is safe. Proof: install shows `qr@0.5.5 overridden` with 0.7.2 gone; a direct Node smoke test ran the exact crashing call (`encodeQR` with border 0) and returned a clean 21x21 grid; dev server restarted on a cleared cache; the user clicked WalletConnect in the live dialog and the QR screen rendered ("Scan with your phone") with a real QR (278px svg, single 233KB merged path) and zero RangeErrors. One separate observation, not caused by this fix: the embedded browser logged repeated `wss://relay.walletconnect.org` WebSocket connection failures while the QR screen was up, so phone-pairing through this particular browser may fail on network grounds; the QR generation itself is local and works. Phone-scan confirmation is a user-side step. Files: frontend/package.json (overrides), package-lock.json.

33. **Frontend Sepolia wiring done: env swap mechanism, chain narrowing, and the shop-themed connect dialog, 16 Nov 2026.** Step 4.5 of the plan executed, minus the Vercel deploy (phase 5). The address sets are now two committed files, `frontend/env/local.env` (Hardhat, canonical for UI work) and `frontend/env/sepolia.env` (canonical set 3, policy 206), and `npm run env:local` / `npm run env:sepolia` (scripts/use-env.js) copies the chosen one into gitignored `.env.local`; the swap preserves a WalletConnect project id already present, so it can never be lost or point at a dead set. `seed-sepolia.js` now rewrites `frontend/env/sepolia.env` automatically after a successful seed, keeping the frontend permanently in sync with the canonical deployment. A new `NEXT_PUBLIC_CHAIN` var narrows RainbowKit's network list to match the addresses: `sepolia` offers only Base Sepolia, local keeps Hardhat plus Base Sepolia as before. `Providers.jsx` also gained optional `NEXT_PUBLIC_BASE_RPC_URL` transport support for the later Vercel deploy. The connect dialog was themed to the shop's design tokens per the phase 4 popup ruling (the dialog is ours; wallet-owned confirmation screens are never themeable): surface #fffaf3 modal background, ink #33221d text, ink-soft #7a5c4d secondary, teal #0a6e68 accent and selection borders, field #fcd9b8 close button and hover fills, cherry #e4572e error states, Nunito body font; all contrast pairs are from the measured table (ink-soft on surface 5.8:1, above the 4.5:1 floor). One real bug hit and fixed: RainbowKit validates theme keys strictly and the first draft used invented keys (modalTextDisabled, desktopSelectedOptionBorder, displayBackground); the prerender failed with "Path colors -> modalTextDisabled does not exist", and the fix uses only keys from the installed themeVars list (modalTextDim, closeButton, generalBorder, menuItemBackground, etc.). Proof: production build green on the Sepolia env, dev server boots, home renders the connect prompt, dialog opens listing Rainbow, Base, MetaMask, WalletConnect, and the live CSS vars on the dialog element read back exactly the shop tokens. The only console errors are WalletConnect's 403/400 against the placeholder project id "local-dev-only", which is the known user-side blocker: injected wallets work now, QR/phone connect needs the user's real project id pasted into .env.local (or env/sepolia.env). Also learned: `next build` fails with a confusing /_document error while a dev server shares the .next folder, so the stale local dev server was stopped; the hardhat node on 8545 stays untouched. Next: user WalletConnect id, then step 4.6 full-flow test on Sepolia with real wallets, then Vercel.

32. **The seed story is live on Base Sepolia and the canonical set is the third deployment, 16 Nov 2026.** `seed-sepolia.js` attaches to the deployed contracts (never redeploys) and maps the local five-actor story onto the three funded wallets: local a0 (shop) → SHOP, a1/a2/a3 → FRIEND as the counterparty in both directions, a4 (blocked) → STRANGER. The five-gift story matches seed-local.js exactly, same messages: id1 NVDAc shop→friend 2 shares immediate, claimed by friend (Claimed); id2 MSTRc shop→friend 10 shares unlock +2d (Pending, locked, cancellable); id3 MSTRc friend→shop 2 shares immediate (Pending, unlocked, claimable, canClaim (true,0)); id4 AAPLc friend→shop 1 share unlock +3d (Pending, locked, canClaim (false,2)); id5 CRWVc shop→stranger 5 shares immediate, Refused with reason 7 ReceiverBlocked. The refusal is real end to end: canClaim(5) returned (false, 7) *before* the claim, from the live registry's BLOCKLIST on CRWVc's receiver scope, no app-level blocklist anywhere; the stranger's claim then recorded Refused without reverting, and the 5 CRWVc sit in the escrow refundable to the shop. TSLA is never minted, so the shelf keeps its zero tile. Two script flaws were found and fixed on the way, both caught by the assertion design, neither ever breaking the chain. First, an idempotency flaw: the original shortfall minter ran on every invocation, so a re-run topped the wallets back up to their pre-gift targets after the tokens had already moved into gifts, over-minting the shop and friend (no gift was duplicated). Fix: minting and gift creation are now one first-seed-only block gated by nextGiftId === 1; a re-run only re-asserts. Second, a balance-assertion bug: verify-sepolia.js leaves proof dust by design (a 10-share CRWVc top-up mint to the shop, 1 raw unit to the friend), which the exact-mint version did not account for. Fix: within the first seed, minting is shortfall-based to exact targets (safe because no gift exists yet), so the dust is absorbed and all absolute raw-unit assertions hold. Also, seededAt is now written to .sepolia.json only after every assertion passes. Because tokens cannot be burned, the second set (whose story was correct but whose shop shelf held 45 CRWVc instead of the designed 35 after the flawed re-run) could not be cleaned, so per the pollution-reset ruling a full third cycle was run: deploy → verify (policy id **206**, tx `0xf6eaa03e67af3affc90bd40e5b7cdc48b1807ca777e7f15ab25343227df1eed9` block 59515501, all four hard gates passed again including isAuthorized(206, stranger) FALSE, blocked transfer mined status 0 with PolicyForbids, NVDAc uiMultiplier set to the real mainnet value 1000537939576369481) → seed, which finished with **24 of 24 checks green**, and an idempotent re-run (zero writes, nextGiftId 6, all assertions green again) proved the fix. Canonical set 3: Gate `0xa9f0A60710499Fee6186e2Fed549cb2D8159600c`, Escrow `0x54674dfc3AD8dCf08AA9266F3ccd46a71E87ad38`, NVDAc `0x565dC12333aa238667fD6eE54b9301680Cc3AcA3`, MSTRc `0x514770F1955D9cC36519DDEFCCebB99BcA06F2B9`, AAPLc `0x2a0E9765B523045207A4bD40F00778A03026D340`, TSLAc `0x082fF8DaF58be3D8C427765856cF86F1518A527A`, CRWVc `0x60205dcABa6E616F82589b453fB7942a247083E0`, policyId 206, recorded in contracts/.sepolia.json with verifiedAt and seededAt. Dead sets, never point at: set 1 (policy 204, addresses in log 31), set 2 (policy 205, Gate 0xB932199c47243e7A0C304a1E8D3363F91390731d, Escrow 0x7f836A917109dAE2587fab0927C0f78cFCc8cDCA), and the orphan gate 0x00a002f74c93586FFC49A911DaD2C988d23F8E3A from an ECONNRESET partial deploy. Total spend across all three cycles: about 0.00015 test ETH from the shop, 0.000015 from the friend, 0.0000015 from the stranger. Next: frontend Sepolia wiring (env addresses from set 3, chain config, connect-dialog theming).

31. **Deployed to Base Sepolia and VERIFIED against the real registry, 16 Nov 2026.** User funded all three generated wallets (0.01 ETH each) and said go. `deploy-sepolia.js` ran clean through all four guards and deployed seven contracts: EligibilityGate `0xe95d18883206C7365E3954e38af415f529405E54`, GiftEscrow `0x9D64B766257937cf4E9e566025EdD4f6C8C719C2`, NVDAc `0x47FFc838426d141149D12c68f3fbDc10afc49665`, MSTRc `0x656644a1aB71955Aa61a91F1Af4a646e605EbD63`, AAPLc `0x9d453416139B5b4B6bCbAc2A7D90AD99b195EFF7`, TSLAc `0x7cCA3dDA8402560B022BecA6d49f7ef8c2FF7879`, CRWVc `0x43638cEea3c768e8b19F467bC21297a1165b6913`, all against the real registry `0x8453000000000000000000000000000000000002`; addresses saved to gitignored contracts/.sepolia.json. `verify-sepolia.js` then ran live, and its own read-first design earned its keep three times: each of three script bugs (all in the script, none onchain) stopped the run before any write. The bugs, all ethers v6 shape surprises, fixed in place: integers decode as BigInt so the decimals check compared 8n to 8; a contract call resolves to the sent transaction, not the receipt, so status checks must await .wait(); and a mined receipt carries no revert bytes, so the blocked-transfer proof now replays the same call as a simulation read to name the error. Final passing run: all reads green (registry answers with its 0xef precompile marker; per token real registry, 8 decimals, pause off, multiplier read live, scope constants byte-identical to Base's, sender/executor policies 0; policy 0 sentinel allows all). Policy id **204** mined via createPolicyWithAccounts(shop, BLOCKLIST, [stranger]), tx `0xc89bf1dc7f2db96efd19e789d512a815c8c3b6268ad41a4a7662d8e97c3e5006` block 59504688, id recorded to .sepolia.json the moment it mined. **All four hard gates passed, including gate 2: isAuthorized(204, stranger) returned FALSE, the first time in this build's history the real registry has said no about anything.** Gate 3 proved friend still authorized, gate 4 proved shop is the policy admin. CRWVc's receiver scope set to 204 and read back equal. NVDAc's uiMultiplier set to the real mainnet NVDAc value `1000537939576369481` (1.00053793957637e18) and read back, so the frontend conversion is now provable against a real non-1 multiplier. Blocked transfer shop→stranger of CRWVc mined as a genuine failed transaction, receipt status 0, revert named PolicyForbids `0xa43fec12`, stranger's balance moved not at all. Unblocked transfer shop→friend mined status 1 with an exact one-raw-unit delta. Idempotent rerun proven: second and third runs reused policy id 204 and skipped both setters. Total cost of deploy plus all verification runs: about 0.00004 test ETH from the shop wallet; friend and stranger wallets untouched at 0.01 each, ready for the seed story. Next: seed-sepolia.js, then frontend Sepolia wiring and connect-dialog theming.

30. **The three test wallets are generated, not hand-made, and the Sepolia verification script is built, 16 Nov 2026.** User ruling after confusion about "wallets that need funding": nobody creates wallets in a wallet app for this. `contracts/scripts/make-test-wallets.js` generates three fresh random throwaway keypairs, SHOP, FRIEND and STRANGER, into gitignored `contracts/.env`, prints only the addresses with faucet instructions, and never prints a key. Fresh random keys are required because the well-known keys dev tools ship with get swept by bots within seconds of being funded on a public testnet. The script is idempotent: an existing role key is kept, so re-running never changes a funded address; tested live, two runs produced identical addresses. The user's only errand is one Base Sepolia faucet claim per address: SHOP `0x272667013c50df01526f84c6CE75066e772DF9f3` (deploys, creates the policy, owns gate and tokens, mints, sends gifts), FRIEND `0xA0fc3a45b436B3a370c1cA75D91D95C4895B7329` (receives and claims), STRANGER `0xac02eFe4BA533b0DE34488f5Cad519934FE18fC9` (blocked; its refused claim proves the refusal path). FRIEND can later become the user's own phone wallet with a one-line env swap at seed time. `hardhat.config.js` baseSepolia accounts now come from SHOP/FRIEND/STRANGER_PRIVATE_KEY in role order with the old PRIVATE_KEY fallback; scripts resolve signers by address derived from the env keys, never by blind index, so a partially filled env cannot shift a role silently; tested, three signers load in role order. `contracts/scripts/verify-sepolia.js` built to the agreed design. Before any chain call it recomputes all four registry selectors from its local ABI and compares with Base's documented values (createPolicyWithAccounts 0xa2d3044f, isAuthorized 0x55a1179e, policyExists 0x330f5637, policyAdmin 0x09dd0a47); the self-check passed. PART 1, reads, always runs and costs nothing: registry answers with its precompile marker; per token, points at the real registry, decimals 8, isPaused(0) false, uiMultiplier read live and recorded never assumed, the three scope constants byte-identical to Base's, sender and executor policies at 0; registry policy 0 sentinel authorizes everyone. Any failed read stops the script before any write. PART 2, writes, runs only with a funded shop and a known stranger: mine createPolicyWithAccounts(shop, BLOCKLIST type 0, [stranger]) or reuse the id recorded in .sepolia.json (the id is saved to the file the moment it is mined); assert the four hard gates, gate 2 being isAuthorized(id, stranger) FALSE, the only place in the build where the registry is asked to say no and a wrong id fails open and silent; only then setPolicy on CRWVc's receiver scope and read the id back; set NVDAc's uiMultiplier to the real mainnet NVDAc value 0x0de29ff478c03149 (1.00053793957637e18) and read it back, so the frontend conversion is provable against a non-1 multiplier; prove the blocked transfer shop→stranger reverts with the real B20 error PolicyForbids 0xa43fec12 and moves exactly nothing (error is deep-scanned for the selector because ethers wraps reverts in varying shapes); prove the unblocked transfer shop→other succeeds with status 1 and an exact balance delta. A dry shop wallet stops after PART 1 with a plain message and the write step resumes on re-run. Guards tested live: localhost refused, baseSepolia without .sepolia.json stopped after the selector self-check with zero chain calls. Nothing has been deployed or spent; deploy and verify both wait on the faucet claims.

29. **Phase 4 opened, the three wallet questions answered, and the Sepolia deploy script built with guards, 16 Nov 2026.** User gave the go-ahead for phase 4 after three questions, answered of record. One, the connect dialog is ours to theme and will take the shop's own colours, corners and fonts as part of this phase, with a fully custom shop-built dialog as a later option only if the user asks; the wallet's own confirmation screens, the extension window and the phone approve screen, are not ours and must never be themed, because that screen is the wallet checking with its owner and a site that could repaint it would be a site stealing. Two, three funded wallets by role, addresses to be created by the user: the shop wallet that deploys, creates the policy, owns gate and tokens and sends the demo gifts; the friend wallet that receives and claims; the stranger wallet the gate blocks, whose single refused claim proves the refusal path on the real network; one faucet drip each is plenty on Base Sepolia. Three, the WalletConnect project id is a public name tag from WalletConnect's developer dashboard that lets phone wallets and the QR path talk to the site; not a secret, pasted into the frontend env by the user, and without it extension wallets still work while phone paths die. First build piece: `contracts/scripts/deploy-sepolia.js`, deploying gate, escrow and the five test tokens against the real registry at 0x8453000000000000000000000000000000000002 and nothing else, with four guards in order: any network but baseSepolia refuses, a missing deployer key refuses, a registry address with no code on the reached chain refuses, and a deployer holding no ETH refuses; it saves its addresses to gitignored contracts/.sepolia.json for the later scripts. Guards one and two tested live: localhost refused, and baseSepolia without a key refused before any chain call. Policy creation, the four hard gates, minting and the gift story stay in verify-sepolia.js and seed-sepolia.js, not built yet. Nothing spends anything until the user's funded key exists.

28. **The pages read the chain's clock now, and two doorbell bugs the detector caught, 16 Nov 2026.** User ruling on the wall-clock finding: fix it. New shared reader `frontend/lib/useChainNow.js`: wagmi's useBlock reads the latest block, its timestamp becomes the page's "now", re-read on the same POLL_MS cadence as every other read, with the device clock standing in until the first answer so nothing waits on a load. Sent, Home and Send all take their now from it: Sent's expired badge, refund key and cancel key; Home's badges, replacing the old thirty-second device timer; and Send's day checks, so the form judges the picked dates with the same calendar the chain will judge them by, because the contract measures unlock, expiry, the cancel window and the refund right against block.timestamp. While QA'ing this, the detector caught a second and older bug: the doorbell rang on every fresh page load for anyone with waiting gifts. Root cause: useIncomingGifts handed the doorbell an empty list before the chain had answered, the doorbell took that empty list as its known baseline, and the first real answer looked like a fresh arrival; the six-second fade and the seven-second shot waits had hidden it since the doorbell was built. Fix: the hook now hands null until the chain has answered once, which the doorbell already understood. The same detector run showed the sticker landing on the wallet chip while it rang, so the sticker now hangs from the header itself, absolute at top calc(100% + 10px) right 16px, following the sign's height on any width and never covering the chip or the toast. QA: detector exit 0 on /sent, / and /send; proof shots with the chain moved 31 days ahead and the browser clock untouched, 02-ui/shots/clockfix-01-sent-expired.png shows the expired badge, its sentence and the Refund key on the sent page and clockfix-02-home-expired.png shows the same truth on Home's rows, where before the fix both said waiting, and both shots also show a silent fresh load with waiting gifts present. Housekeeping: the chain was killed, restarted and reseeded to the canonical story and the real clock.

27. **Checkpoint 5 run, the full local story pass with a shot per beat, 16 Nov 2026.** Executed on the user's go-ahead ("ok run it"). Chain beats were driven by a new development tool, `contracts/scripts/checkpoint5.js`, one beat per invocation through the env var `CP5_BEAT` because hardhat rejects custom CLI params with HH305; like the seed it is local-only and never touches Sepolia. Shots came from a scratch playwright runner, a fresh page per beat at 1280 wide with a 7-second settle, kept as 02-ui/shots/cp5-01 through cp5-10 and gitignored like all shots. The ten beats, each inspected and holding: 1, the home shelf at start as a0; 2, the filled send form, 3 AAPLc to a2 with the note "For the road trip, again."; 3, the new gift on top of a2's waiting pile with a live Claim key; 4, the same envelope in the settled pile with its claimed postmark after a2 opened it; 5, the blocked address a4's inbox wearing two refused envelopes with reason lines, the seed's gift 4 and gift 8 made by this pass; 6, a0's sent page with the returned badge on top after refunding gift 8; 7, the cancelled badge on gift 7, cancelled before its unlock; 8, the expired-unclaimed row on a1's sent page with its badge, its sentence and the Refund key; 9, the refunded badge after gift 2 came home to a0; 10, the final home shelf re-ranked by holding, CRWV 35 biggest, then MSTR 20 after its return, NVDA 18, AAPL 2. Two findings. First, contract behaviour of record: an early claim does not refuse a gift, it reverts with NotUnlocked() and changes nothing, so the only path where the chain itself records Refused is the gate-block path; the refuse beat was redesigned accordingly, gifting claimable stock to the already-blocked a4 and letting a4 try. Second, a real product finding that awaits the user's ruling: the sent page decides expiry from the visitor's wall clock (`const now = Math.floor(Date.now() / 1000)` in app/sent/page.js, driving expiredPending, canCancel and statusBadge), so after the pass moved the chain clock 31 days the chain was ready to refund expired gifts while the page still called them Waiting, because the visitor's own calendar had not moved. The chain holds the truth and the page's words can disagree with it in either direction depending on whose clock is looking. Proposed fix, NOT built: the sent page reads the chain's latest block timestamp as its "now" instead of the browser clock, one extra read on the existing poll. Beat 8's shot method, recorded for honesty: the pass's own beat order had already refunded a0's expired gift before its picture, so the expired-pending state was photographed on a1's sent page, where gift 3 from a1 to a0 sat pending past expiry after the clock move, with the shot browser's Date.now shifted to the chain's date, 1797494934000; the shift was confined to that one shot because every beat got a fresh page. Housekeeping after the pass: the chain was killed, restarted and reseeded, restoring the canonical story and the real clock, so the three checkpoint gifts, ids 6, 7 and 8, no longer exist in the canonical state.

26. **Sent confirmed and the reshaping complete, session four, 16 Nov 2026.** Sent page only, per approved plan items 2 and 4. The dashed preview note is deleted from Sent, which completes the preview ruling: no preview label remains anywhere in the product, the page notes, the claim room line and the proposed pill word are all gone and nothing replaced any of them. The rest of Sent was confirmed already true rather than changed: one pile newest first, the sort living in the page's own memo; row height grows with content, the refused row carries its reason line and its Refund key and stands tallest while the claimed row stays short; width always full; long lists scroll the page; Refund and Cancel keys appear only when the chain allows them. QA: impeccable detector exit 0 on /sent; shots 02-ui/shots/sent-desktop.png and sent-mobile.png inspected by eye: three rows in three heights, newest first, no note on either width. All four reshaping sessions are now complete, Home and Send and Inbox and Sent plus the claim room; checkpoint 5, the local end to end story pass with a shot per beat, is the next thing on the plan and waits for the user's go-ahead.

25. **Inbox behaviour pass and the preview's last hiding place cleared, reshaping session three, 16 Nov 2026.** Built per approved plan item 2 and the preview ruling, Inbox page and the shared claim modal only. The waiting pile now sorts newest first inside useIncomingGifts, so every subscriber, Inbox and Home and the top bar doorbell, sees one order; the settled pile already had it. The rest of the row behaviour was confirmed already true rather than changed: envelope height grows with what is inside, width is always full, long lists scroll the page, Inbox keeps its two piles. The dashed preview note is deleted from Inbox. The claim room loses its preview line and the stylesheet loses the now unused modal-preview rule; in preview the room still opens and the key stays greyed, unchanged. QA: impeccable detector exit 0 on /inbox; shots inspected by eye: inbox-desktop.png and inbox-mobile.png show the waiting pile newest first with the AAPL gift on top and no note, claim-modal-desktop.png shows the room opened through the live Claim key with no preview line and Open it greyed, inbox-settled-desktop.png at the claimed address shows the open envelope with its tilted claimed postmark and the empty waiting sentence keeping its existing dashed shop-note look. The machine restarted mid session: hardhat node and dev server were brought back up and the chain reseeded to the same deterministic addresses before any of this was shot.

24. **Send rebuilt with natural-width boxes, reshaping session two, 15 Nov 2026.** Built per approved plan item 3 and the preview ruling, Send page only. The three short answers, share count and open day and offer end day, now share one line, each box only as wide as its answer needs: the share count is a fixed 150px and the two dates share the rest of the line; the who field caps at 460px because an address is long but it is not the page; the note keeps its full width box and grows one row taller; the send key sizes to its label, size wide dropped. On a phone the trio collapses to one column and the who cap lifts. Field ids, hints and the All of it link are untouched. The dashed preview note is deleted from Send. The counter card's own tilt is retired here, the last bent card in the sheet, which makes session one's global tilt retirement fully true. QA: impeccable detector exit 0 on /send; shots 02-ui/shots/send-form-desktop.png and send-form-mobile.png inspected by eye: trio on one line, who box stops early, note tall, key small, card straight. Inbox and Sent keep their preview notes until their own sessions.

23. **Home rebuilt as a rank-sized shelf, reshaping session one, 15 Nov 2026.** Built per approved plan items 1 and 2 and the preview ruling, Home page only. The shelf shows only stocks actually held, sorted biggest holding first, tile size stepped by rank (r1 190px down to r4 108px, medallion 96px down to 46px), ties sharing a step, each tile standing on its own ink-soft board with bottoms aligned; empty stocks are absent entirely, no whisper line, per the user's stated wish; an empty bag shows one shop-note sentence with the door word "open your inbox"; no wallet shows a connect sentence. The waiting list now sorts newest first like the sent list. The dashed preview note is deleted from Home; the other pages keep theirs until their own session, per the one-page-per-session rhythm. Every card and row tilt is retired across the stylesheet, tiles, gift rows and envelopes alike; sticker and postmark tilts stay as locked motifs. Phone width shows two shelf slots per line with tiles filling their slot. QA: impeccable detector exit 0 on /; shots 02-ui/shots/home-shelf-desktop.png and home-shelf-mobile.png inspected by eye: four tiles in four sizes on four boards, TSLA absent, row shapes unchanged.

22. **Reshaping plan written, awaiting approval, 15 Nov 2026.** Picks locked from the sketches: stock shelf option A, rank sized tiles, biggest holding leads; gift rows keep their current shape with codified behaviour; Send form option B, boxes stay but each is only as wide as its answer needs, short fields share a line, the send key fits its label. User ruling on the preview notice, first "is there a need to add the preview... dont add that", then, when offered the single word "preview" inside the address pill, "why would i give wat i know says previwe to a judge? the preview goes"; final ruling: every preview label is deleted, the dashed note on every page, the claim modal's preview line, and the proposed pill word, with nothing replacing them. Consequence recorded and accepted by the user: a no-wallet demo browse shows dead keys and an address the visitor does not recognise, with no explanation anywhere; the real testnet wallet path built in phase 4 is unaffected and shows no labels either. Possible later mitigation only if the user asks: dead keys could explain themselves on click, the same approved family as the wrong-network prompt. Whisper line under the shelf: never answered, so the plan defaults to the user's earlier stated wish, empty stocks fully hidden with no whisper line; one word "whisper" brings the single soft naming line back. Plan order: Home first (shelf, row behaviour, pill word), then Send (form option B), then an Inbox and Sent pass for the row behaviour rules; buttons, badges, envelopes and the claim modal untouched. One page per session, each reported before the next. Nothing built until the user approves.

21. **Reshaping picks, first two families locked, 15 Nov 2026.** User picked option A for the Home stock shelf after the three-panel sketch (02-ui/sketch/tiles-sketch.png): tile size follows rank of holding, biggest holding leads. The sketch's dashed tag for an empty stock is upgraded by the user to not showing at all, with one open question left: whether a single soft whisper line under the shelf may name the empty stocks ("not in your bag today: TSLAc"), my vote yes, answer pending. Shelf behaviour rules agreed: sizes are rank steps (1st big, 2nd medium, 3rd small, 4th and beyond tiny, ties same size) so any number of stocks stays sane; more held stocks than fit a line wrap to a second shelf line with its own shelf rule; phone shows two tiles per line; a bag with nothing held shows one plain sentence with a door word instead of tiles; adding a stock later means deploying a token and adding it to config, and the shelf ranks it like the rest. User kept the current gift row shape as is, words "the current one works", with behaviour rules codified: newest first; row height grows only when content needs it, a long note wraps to two lines and a reason line adds its own height; width always full; long lists scroll the page; Inbox keeps waiting and settled as separate piles; Sent is one pile newest first; an empty list keeps its existing plain sentence with a door word. Sketches are throwaway files in 02-ui/sketch/. Two families remain open: the Send form fields and the preview notice; defaults proposed are ruled underline fields with a box only around the note, and a small hanging tag instead of the full width dashed box; the user may accept in words or ask for three-panel sketches.

20. **Box reshaping finding accepted, nothing built yet, 15 Nov 2026.** User criticism, accepted in full: v5 puts every piece of content in an identical rounded rectangle, then tilts each copy a degree or two to look handmade. The tilt was a cheat that confessed the box itself was wrong; an expert brief specifies variation in the structure, not as decoration over clones. User also found Canva cannot select elements inside a flat screenshot, so the Canva marking loop can point (arrows, boxes over an area) but cannot grab; for this reshaping the loop is conversation first, then code, then the user's eyes on the live page. NEW PRINCIPLE proposed for approval: size and shape follow meaning, that is what is inside (content length), what it matters (hierarchy, freshness), and what state it is in (sealed, opened, refused); never identical clones, never random jitter, never bent perfection. Families to reshape with my recommendation each, awaiting the user's pick per family: (1) Home stock tiles, sized by holding, a zero-share stock becomes a slim out-of-stock tag instead of a full card; (2) gift rows on Home and Sent, drop the box, the medal or envelope object plus open text standing on a thin shelf line, row height growing with the note; (3) Inbox envelopes, postal sizing by note length, an opened envelope wider than a sealed one; (4) Send form, ruled underline fields instead of six boxes, only the note keeps a box; (5) the preview notice, a small hanging tag instead of a full width dashed box. Buttons, badges and the modal card stay as they are. Nothing gets built until the user picks per family.

19. **All seven pages placed in Figma as editable frames, and the read-back path rerouted, 15 Nov 2026.** New file "Stocks Maxxing shop pages", fileKey DS0HmS5qxMQ0ETcbZrs4ZS, page renamed "Shop pages (edit here)", because the old mock file LlEoPTow4gHQwZVBBltk8E is unreachable from this account. Frames, every shape a real layer, no pasted screenshots: Home 3:2, Send 4:2, Inbox sealed 4:108, Inbox settled 5:14, Sent 5:97, Claim modal over dimmed inbox 6:2, Doorbell sticker 6:109. They match the current code and the current seeded story, including the four fixed confetti marks patched into every header. USER WORKFLOW APPROVED: the user edits these frames to show the fixes they cannot describe in words, sends the link back, and I fix the code to match their edits. FINDING, hard limit: the Figma account is a Starter plan with a View seat, which Figma documents as up to 20 MCP tool calls per month; the allowance ran out immediately after the last frame landed, and once spent the server refuses every call, writes included, until the monthly reset. Consequence and agreed fallback: I cannot open the file through the bridge to read the user's edits this month, so the user exports each frame they changed as a PNG (select frame, Export panel, PNG, or right click and Copy as PNG) and drops the images into this chat or into 02-ui/figma-edits/; I read those images with my own eyes against the current page shots and fix the code from what I see. The Figma frames stay the user's marking surface either way. Honest caveat told to the user: the frames went in unverified by screenshot because the limit hit at that exact moment, so anything that looks off inside a frame is itself feedback. Checkpoint 5 still waits for this loop to finish.

18. **Claim modal built, the last screen of the five, 15 Nov 2026.** The Claim key on a sealed Inbox envelope is no longer a direct write but a door: it opens a modal, one room with the shop dimmed behind it. APPROVED shape, including the user's ruling on the one open question: preview opens the room read-only, so the best screen in the product is visible to anyone browsing without a wallet, with the Open it key greyed and one line saying "Preview mode. Preview can look but cannot open gifts." Inside the room: the same sealed envelope component the list wears, an "Inside: N SYM" line in the display font, one custody line in plain words ("Right now the stocks sit in the shop's keeping box. Not in your wallet and not in the sender's. When you open the envelope they move straight to you."), exactly one acting key, "Open it", plus a "Not now" key, with Escape and overlay click also closing. On success the room closes silent and the envelope opening lift in the list behind it is the feedback, keeping gate 16 intact. A refusal at claim time keeps its sentence inside the room while the room is open on that gift, and falls back to the toast only if the room was already closed; unexpected wallet failures still toast. FINDING folded into the build: opening a room is not a chain action, so the list's Claim key is now live in preview whenever canClaim allows, teal like a real key, and only truly blocked keys stay grey with their reason; this retires the item 14 finding that allowed and refused keys looked alike in preview. The room keeps a snapshot of the gift taken at the door, but the live canClaim wins while the gift still sits in the waiting list, so a rule that changes while the room is open is honoured. The entrance is a one-shot 180ms scale-in, zeroed by the reduced-motion block and recorded in the CSS stamp. QA: detector exit 0 on /inbox; 02-ui/modal-check.js walks the first live key into the room in preview and shoots desktop and 375 pixels, kept as claim-modal-desktop.png and claim-modal-mobile.png.

17. **Home reshaped into a read-only notice board, 15 Nov 2026.** APPROVED go-ahead given after the user examined the envelope Inbox and the Sent page. Every action key left Home for good: the Claim key and its reason sentence are gone from the waiting rows, the Refund and Cancel keys and the refused and expired sentences are gone from the sent rows. In their place each row wears its badge plus one teal door word in the .door-word style: a waiting row says "open your inbox" and leads to /inbox, a sent row says "see it in sent" and leads to /sent, and an empty sent list ends with "send a gift" exactly as the Sent page does. The shelf tiles keep their Send keys into /send with the stock preselected, so every clickable thing on Home is a door into the page that owns the action and no key on Home touches the chain. The write machinery left page.js with them: no useWriteContract, no receipt waiting, no toast, no canClaim multicall and no blocklist read, because nothing here needs them anymore. One small addition of my own, logged as a finding: Home's three reads now refetch on POLL_MS like Sent and Inbox, so the board stays current while it is open and a gift that arrives shows up without a reload, while the doorbell sticker still rings from the TopBar. Housekeeping the same day: the machine restart had left a surviving hardhat process holding port 8545 and a dead dev server; the survivor was killed, a fresh node started, seed-local.js re-run so the chain carries the curated story with no stray QA gifts, and the dev server restarted because Next only reads .env.local at boot and the seed rewrites it.

16. **Sent page built, Refund and Cancel leave Home for good, 14 Nov 2026.** The Sent page is live at /sent as option A drew it: one list, newest first, of everything the viewed wallet sent, each row a badge plus, only when the chain allows it, one of the two protecting keys. The gating mirrors the contract exactly: Refund shows on refused gifts and on pending gifts past their expiry, Cancel shows on pending gifts before their unlock, and immediate-unlock gifts show neither because they have no cancel window. A refused row keeps its plain reason sentence; an expired pending row gains one new sentence, "This gift expired unclaimed. You can take the stocks back." The top bar now carries four links everywhere, home, send a gift, inbox, sent, with the current page in teal; the mock drew three links off the Sent page only because the page did not exist yet, and a consistent nav beats that artefact. An empty sent list ends with a teal door word into Send, and a new .door-word style carries it, ready for the Home reshape. Success stays silent, refusals and unexpected write errors keep the toast. QA: detector exit 0 on /sent and on Home with the new nav; desktop and 375-pixel shots show the four links fitting one line on mobile. FINDING: the local chain now carries three stray gifts from the doorbell and envelope checks (ids 6, 7, 8), visible in sent lists; they are QA artefacts and a re-seed clears them.

15. **The Inbox becomes a mailbox of toy envelopes, 14 Nov 2026.** The user corrected the Inbox after seeing it: it should carry the interface of a message box, envelopes, not counter rows. Reasoned together and APPROVED with one addition of their own: the envelope does an opening animation when you open it. Locked shape: waiting gifts are sealed toy envelopes drawn in the flat shop language (surface card, ink outline, flat triangular flap, the stock medallion as the seal on the flap tip, the note tucked under the seal and fully visible, dates as plain lines); settled gifts are opened envelopes, flap lifted, with the state badge worn as a tilted postmark stamp, same words and colours as today. Two builder cautions accepted into the decision: no paper texture and no handwriting font anywhere on the envelope, and the note stays visible on the front because preview mode cannot claim, so a truly sealed note would never be readable in preview or in judging. The opening animation is a one-shot fixed-value keyframe on the flap, triggered when a gift's state flips from waiting to settled while the page is open, that is when your claim confirms; reduced motion zeroes it like every other motion here. Page 4's claim modal will inherit the same envelope component, and on success the modal closes so the envelope opening in the list is the feedback, keeping success silent; refusals keep their sentence in the modal. Home and Sent keep their rows; the envelope lives only in the Inbox. QA'd the same day: the detector exits 0 on the inbox; the flap lift was caught live by 02-ui/envelope-open-check.js, which parks a fresh gift in a viewed mailbox and settles it by sender cancel while the page watches, because a sender cancel needs no recipient key and immediate-unlock gifts have no cancel window; sealed, mid-lift, opened, settled-postmark and 375-pixel shots are kept in 02-ui/shots.

14. **Inbox (page 3) built and QA'd, doorbell proven live, 14 Nov 2026.** The Inbox page is written at frontend/app/inbox/page.js exactly as the approved Figma frame shows it: a "Waiting for you" group whose Claim keys are gated by canClaim with the claimSentence reason under any off key, then a "Settled" group with badges, then the preview note and the "Opening your mailbox." loading note. The 10-second poll lives in a shared hook, frontend/lib/useIncomingGifts.js, used by both the top bar and the inbox, and wagmi dedupes the identical queries so both subscribers share one poll. The top bar now carries the page links home, send a gift, inbox, with the tilted amber count sticker on the inbox link while gifts wait, hidden on /inbox itself, and the Doorbell component lives in the top bar so every page hears arrivals. FINDING, verified live: with Home open as hardhat account #5 (0x9965...A4dc, an empty mailbox), a real createGift from a0 to #5 rang the doorbell sticker within one poll, no refresh, and ticked the count sticker to 1; the proof shot is 02-ui/shots/doorbell-ring.png and the check is kept as 02-ui/doorbell-check.js. QA: the impeccable detector exits 0 on /, /send and /inbox; screenshots at 1280 and at 375 (mobile width verified at exactly 375 pixels) show the inbox stacking cleanly with the nav wrapping under the wordmark. FINDING: in preview mode every Claim key wears the shared disabled toy-key style (field fill, soft ink, 55 percent), so an allowed-but-preview key and a refused key look alike; the reason sentence under the refused one is the only difference, and that is accepted because preview never acts. FINDING and fix: after the nav landed, two fixed confetti marks sat on the nav band and the teal ring above the inbox link read like a second badge next to the count sticker; c2 and c4 were nudged into the free top strip (left 41 top 10, left 57 top 26), motif unchanged, and the re-shots confirm the band is clear. Shots stay local, they are gitignored.

13. **The arrangement locked as the Figma mock shows it, and the doorbell, 14 Nov 2026.** The user opened the Figma mock (file key LlEoPTow4gHQwZVBBbtk8E, "Stocks Maxxing shop screens", built through the Figma MCP as editable layers with the shop tokens as variables) and ruled that it needs no rearrangement: Home is the notice board as drawn, three read-only aisles whose teal words are doors; Inbox holds waiting gifts with Claim keys and reasons, then a Settled group; Refund and Cancel live on their own Sent page, option A, with a fourth nav link; the top bar carries home, send a gift, inbox and sent, and the inbox link wears a tilted amber count sticker while gifts wait. In the same breath the user asked for live arrival: while the app is open, a gift sent to you must appear without a refresh, as an incoming alert. ADOPTED as a poll, not a push: every ten seconds the page re-reads getGiftsByRecipient for the viewed address, diffs against the ids it already knows, and on a new id shows a tilted sticker alert, "A gift just arrived. Open your inbox.", that links to Inbox and fades on its own, and ticks the inbox count sticker up. Polling because wallets and public chain readers only answer when asked; a true push needs a websocket pipe that MetaMask and the public Base Sepolia reader do not offer. "Live" therefore means within about ten seconds, adjustable. This creates one recorded exception to the Gate 16 ruling that toasts are for refusals and unexpected write errors only: the doorbell is neither, it is an incoming notice about someone else's action, and the user asked for it. Events remain the trigger only; the indexed view calls remain the list source, so the no-event-logs read path stands.

12. **Home becomes a read-only notice board, and the hover-effect split, 14 Nov 2026.** The user examined Home with close-up captures of the shelf and one gift row, then ruled: Home is read-only. Nothing on Home performs a chain action. Every clickable thing on Home is a door into the page that owns it: the Send key on a tile opens Send with that stock chosen, a waiting gift row opens Inbox, a sent gift row opens the page that owns sent gifts. Home only tells you what you have inside; sections with nothing in them keep their plain one-line note. Consequences recorded: Claim leaves Home for Inbox; Refund and Cancel leave Home for a page still to be chosen; the user will decide that placement by arranging a Figma mock of the sections, so the question is parked, not dropped. Hover effects: shelf tiles keep the live one-shot `medal-nudge` tilt, provisional until the user sees it; gift rows get no hover effect at all for now, explicitly rejecting inheritance of the tile nudge and deferring any row gesture of their own. A Figma design mock of the movable sections is the next artefact, built through the Figma MCP as editable layers only, never a pasted screenshot.

11. **Send Gift (page 2) built and QA'd, 14 Nov 2026.** `app/send/page.js`, the counter: stock picker of held stocks with the chosen medallion lifted, share amount with an exact "all of it" shortcut, recipient address, optional note with a live byte count, unlock day and offer-end day. Dates are interpreted kindly: an unlock day of today or earlier means straight away, which is what unlock 0 means onchain, and the offer ends at the end of the chosen day. Validation sentences are plain and shown per field after touch or after a submit attempt. On submit the page first mirrors the contract's own gate check with the contract's own roles, `checkTransfer(token, user, escrow, escrow)`, because createGift passes the escrow as executor, not the user; a refusal shows inline from the Send decode table with no transaction spent. Approve is requested only when the allowance is short. Success is silent: a redirect home, where the refetched list shows the new gift. Two bugs found by my own QA before handover: the token query param was uppercased, which broke preselection of symbols ending in a lowercase c, and the first preview implementation disabled the whole fieldset, which greyed the entire counter; preview now disables only the submit key, because typing in a form is not a chain action. Home was refactored onto two shared hooks, `useDevView` and `useStockBalances`, and re-shot identical. A `NetworkNote` component now names the network on any page when the connected chain is unsupported, the one approved exception to the plain-language rule. QA: detector exit 0 on both pages live, mobile capture exactly 375px wide, 58-gate sweep applied with the banned-word fix ("decimal places" removed from an error sentence) and group labels for the picker and the fieldset. Reported to the user for examination.

---

## Verification still owed

These are Phase 4 steps, not open design questions.

1. Mine one `createPolicyWithAccounts(admin, 0, [demoRecipient])` transaction on Sepolia and record the returned id. Only ever simulated with `eth_call` so far.
2. Assert the four hard gates before any token is pointed at a policy: `policyExists(id)` true, `isAuthorized(id, demoRecipient)` **false**, `isAuthorized(id, otherAccount)` true, `policyAdmin(id)` is the admin. Gate 2 is the one that matters. As of 14 Nov 2026 we have never observed this registry return false for anything.
3. Confirm a policy-blocked transfer reverts with `PolicyForbids(bytes32,uint64)`, selector `0xa43fec12`.
4. Confirm `isPaused(0)` reads false on each test token.
5. Read `policyId(TRANSFER_RECEIVER_POLICY)` back from CRWVc after setting it and assert it matches the recorded id.
6. Read `uiMultiplier()` on each token and record it. Do not assume 1e18.

---

## Open questions

Things only the user can settle, or that need a funded wallet.

1. Which Sepolia faucet the user will use to fund the admin and two test wallets. Three wallets need gas: the admin, who creates the policy and deploys, the sender, and the recipient.
2. A WalletConnect project id for `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`. The user must create this in the WalletConnect dashboard. I cannot and must not do it, and I never take credentials.
3. Whether the admin wallet that controls the gate blocklist is the same wallet that deploys and owns the test tokens. Simplest is yes, one wallet, one key in `.env`. It is a testnet key and the README says so.
4. Whether to attempt a single funded `createB20` transaction on Vibenet to settle the activation question. Default is no. It does not change the build, and Vibenet state can reset.
5. Artwork. Phase 5. Placeholders until then.
6. Vercel account and project. The user creates it, I never see the credentials, deployment is through the dashboard only.
7. Origin of the `frontend/` folder. CLOSED 14 Nov 2026 by user instruction ("ignore the folder question"), unanswered and no longer asked. Resolution ADOPTED: the builder verifies the folder is a clean stock create-next-app scaffold before Phase 3 builds into it; if anything inside is not stock output, the builder scaffolds fresh in a new folder and reports the change. The folder stays excluded from commits until it becomes the Phase 3 app, at which point its contents are ours and get committed normally.

Nothing above blocks Phase 1 or Phase 2. Contracts and local tests need no faucet, no WalletConnect id and no Vercel. Items 1 and 2 block Phase 4, item 6 blocks Phase 4 deployment of the frontend.
