# B20 technical facts that affect our contracts

Found during partner research, 13 Nov 2026. Not from Base docs. From the public Hydropump contract repo README (github.com/hydrexfi/hydropump-contracts), corroborated by the Stonks Exchange about page. Both teams have shipped B20 integrations in production and documented what broke.

These are the facts that change our design. Each one has the consequence written out.

## Fact 1: B20 tokens are native precompiles with no bytecode

Verbatim from the Hydropump README: "Most equity quotes are B20s, Base's tokenized stocks, native precompiles at `0xb200…` addresses with no bytecode. They are ERC20 at the interface."

That matches the addresses we already have. Every one of our five tokens starts `0xB200...` or `0xb200...`:
- NVDAc `0xB20000000000000000000078ee7ce2fE4908108C`
- MSTRc `0xb2000000000000000000004884b426556b92883d`
- AAPLc `0xb200000000000000000000C2e324d24d7eEcd1fb`
- TSLAc `0xb2000000000000000000001e800a7f5189430cD0`
- CRWVc `0xB200000000000000000000F111184A74720787E6`

### Consequence
A precompile is implemented in the Base node itself, not as deployed contract code. The stock tokens exist only in mainnet node state.

So B20 stock tokens cannot exist on Base Sepolia. There is nothing to point at. A stock token address returns no code there.

The policy registry is different. It exists on Sepolia as a real precompile, with its own state and real answers. See Fact 6.

Foundry v1.8.4 and later can run Base's precompiles locally with `hardfork = "base:Cobalt"`. That is useful for an optional precompile-level test. It is not required for the build. The required proof that the gate reads a real registry happens on Sepolia, because that is where the demo runs.

Hydropump hit the same wall in their test suite. Verbatim: "test/fork/LaunchB20.fork.t.sol covers all of it against a mock etched at the real AAPLc address, since a precompile cannot execute on a fork."

They etched a mock at the real address. We do not need that technique for the Sepolia build, because our test tokens live at their own addresses and the registry is real. We keep the technique on file for a future mainnet fork test.

## Fact 2: a blocked transfer reverts, it does not return false

Verbatim: "the issuer can block an account or pause the token, and a blocked transfer reverts rather than returning false."

### Consequence
This is where the fatal bug in our spec lived.

The old claimGift spec said: if the eligibility check fails, set status to Refused, emit GiftRefused, then revert the transaction.

In Solidity a revert undoes every state change in that call, including the status write and including the event log. So the gift would stay Pending, no event would ever fire, and under the refund rules at the time, refundGift would never be callable because it accepted only Refused or Expired.

The gift would be stranded. Tokens locked in escrow with no exit. That is the exact failure Base asked us to solve, and our own spec would have caused it. The later one-transaction refund for a Pending gift past expiry closes that hole anyway, but the refusal should never rely on a timeout to become refundable.

Fixed design: claimGift must not revert on ineligibility. It sets status to Refused, emits GiftRefused with the refusal code, and returns false. The transaction succeeds. The state persists. The sender can then refund.

This is now written into the contract spec and the eligibility feature doc.

### Second consequence
Because a blocked transfer reverts, we must never let the actual token transfer be the thing that discovers ineligibility. Check first, then transfer. Our design already does this. It is now load-bearing rather than merely tidy.

## Fact 3: approve is not policy gated

Verbatim: "`approve` is not policy gated, so a successful approval proves nothing about the transfer that follows."

### Consequence
A sender can approve our GiftEscrow contract successfully and still be unable to transfer. The approval succeeding tells us nothing.

So at createGift time the transferFrom can revert even though the approval went through. That failure is safe, because it happens before any tokens move. No funds get stuck. But the user sees an opaque revert.

Two changes:
1. EligibilityGate gains a sender-side check. createGift checks the sender too, so a blocked sender gets a clear message at the form stage rather than a confusing failed transaction.
2. The frontend should pre-check both sides before enabling the Send button. That serves Base's "make clear" requirement directly, and it is the difference between a readable refusal and a stack trace.

## Fact 4: corporate actions move a multiplier, never raw balances

Verbatim from Hydropump: "Corporate actions move a redemption multiplier, never raw balances, so pool accounting is untouched."

Verbatim from Stonks Exchange: "Base records a split by moving a B20 stock's multiplier. Under ERC-8056 that multiplier only rescales the balance you are shown: raw balances, transfers and total supply never change."

### Consequence, the good part
Our escrow stores a raw uint256 amount. If a 2-for-1 split happens while a gift is sitting unclaimed, the escrowed raw amount does not change and the transfer still works. No wrapper needed. No accounting break.

This independently confirms the no-wrapper decision already logged. Two production teams building on B20 both say the raw balance is the correct unit to hold.

### Consequence, the part we have to handle
The raw amount is not the human number. After a split, 10 raw units displays as 20 shares.

So:
- Store and transfer raw units. Always.
- Display through the multiplier. Use `balanceOfUI()` and `uiMultiplier()` from the token, which we already confirmed exist.
- Never do arithmetic on displayed numbers and write the result back as an amount.

Concretely for the Send Gift form: the user types a share count they recognise. The frontend converts it with the exact ERC-8056 relation, raw = uiAmount * 1e18 / uiMultiplier, reading the multiplier from the token at conversion time. The contract never sees a share count. Display goes the other way: uiAmount = rawAmount * uiMultiplier / 1e18. Prefer the token's own `toUIAmount` and `fromUIAmount` helpers where available rather than hand-rolling the math.

CORRECTION, 14 Nov 2026, measured on mainnet by `eth_call` (selector `0xa60bf13d`):

| Token | uiMultiplier | Ratio to 1e18 |
| - | - | - |
| NVDAc | 0x0de29ff478c03149 | 1.00053793957637 |
| MSTRc | 0x0de0b6b3a7640000 | exactly 1 |
| AAPLc | 0x0de0b6b3a7640000 | exactly 1 |
| TSLAc | 0x0de0b6b3a7640000 | exactly 1 |
| CRWVc | 0x0de0b6b3a7640000 | exactly 1 |

An earlier version of this fact claimed none of our five tokens has a non-1 multiplier. That was wrong, and it contradicted our own decision log entry from 13 Nov, which had already recorded NVDAc at about 1.00053793. NVDAc is live proof that a real, current token in our list has a non-1 multiplier. It is not a hypothetical future corporate action.

Consequences:
1. The frontend must read `uiMultiplier()` per token at conversion time and must never assume 1e18. If it assumed 1e18 for NVDAc, a 1-share gift would be off by about 0.05 percent, small but wrong, and wrong in a build whose entire pitch is precision about who owns what.
2. Our TestStockToken returns exactly 1e18 as `uiMultiplier`. That is a deliberate simplification, not fidelity. It is acceptable because the escrow never touches the multiplier at all, it stores raw units, and the conversion math lives in frontend code that will be exercised against the same helper functions. But the local tests cannot catch a hardcoded-1e18 frontend bug. Phase 4 records each deployed token's real multiplier, and the Sepolia tokens should set at least one token's multiplier to a non-1 value so the frontend conversion is tested against it before the demo.
3. Note 9 of the 72 mainnet tokens have a multiplier other than 1, and PMc is the largest at 1.5588. NVDAc is one of the nine.

## Fact 5: the escrow contract is itself a holder

Not stated in either source, but it follows from Fact 2 and matters.

Our GiftEscrow contract holds tokens between create and claim. It is a holder like any other. If the issuer's policy ever blocked the escrow address, transfers out would revert and every unclaimed gift would be stranded.

We cannot prevent that. Two mitigations, both cheap:
1. The design is already pull-not-push. The sender calls refundGift. Nobody's funds move during somebody else's transaction. Hydropump arrived at the same architecture for the same reason, verbatim: "a quote that can blocklist an address, a B20 equity, say, would otherwise make a transfer to it revert."
2. refundGift should be callable by the sender whenever the status is Refused or the gift is Pending past expiry, with no additional gate. Do not put an eligibility check on the refund path. The refund goes back to the person who already held the tokens.

Do not add an admin rescue function. It would undermine the custody clarity that is the whole point of the product.

## Fact 6: the registry is real on Sepolia, and the token is not the registry

Verified 13 Nov 2026 by read-only `eth_call` against Base mainnet, Base Sepolia and Vibenet.

The PolicyRegistry at `0x8453000000000000000000000000000000000002` exists on all three. It returns the precompile marker `0xef` as code and answers real calls.

The token and the registry have different jobs:

- The token exposes `policyId(bytes32 scope) returns (uint64)`.
- The registry exposes `isAuthorized(uint64 policyId, address account) returns (bool)`.

Calling `isAuthorized` on the token reverts. The earlier design did exactly that. It would have failed on every real stock token.

The token stores a policy id per scope. The scopes we care about are `TRANSFER_SENDER_POLICY`, `TRANSFER_RECEIVER_POLICY` and `TRANSFER_EXECUTOR_POLICY`. Each one is a keccak of the role name and matches Base's `B20Constants.sol`.

On Sepolia the registry has its own policies, separate from mainnet. Policies 2, 4 and 6 exist with a real EOA admin. Policy 5 does not exist. `createPolicy` returns a new id. `updateBlocklist` rejects a non-admin caller. This is a live registry, not a stub.

Policy type values are `BLOCKLIST = 0`, `ALLOWLIST = 1`, `UNION = 2`, `INTERSECT = 3`, confirmed in Base's `IPolicyRegistry.sol`. `createPolicyWithAccounts(admin, 0, accounts)` creates a BLOCKLIST with the accounts already blocked, in one call. That is what the demo uses for CRWVc's receiver policy.

### Consequence
We can run a real eligibility check on Sepolia. The token is ours, but the policy decision comes from Base's real precompile. That is the strongest honest position available on testnet.

## Fact 7: the selector scare was false

`policyId(bytes32)` is `0xdb3de624`. Every live stock token answers to it.

`policyID(bytes32)` is a different selector, `0xf6363086`. It is not the one to use.

An earlier note in this project said Base's canonical selector was broken and that copying Base's interface would kill the eligibility check. That was wrong. It came from trusting 4byte.directory, which returned bad data. All selectors are now computed with a self-tested keccak256 in Node and checked against the live contracts.

### Consequence
Copy Base's interface names exactly. Do not rename `policyId` to `policyID`. Do not use a selector lookup service as the source of truth.

### Transfer errors the test token must match

The B20 docs list the exact custom errors. The test fixture uses these, not plain strings:

- `PolicyForbids(bytes32 policyScope, uint64 policyId)`, selector `0xa43fec12`. Thrown when a policy slot denies a transfer.
- `ContractPaused(uint8 feature)`, selector `0xfd8c4245`. Thrown when the paused feature covers the operation. `TRANSFER` is feature 0.

The gate checks before the transfer, so these errors are not the normal user path. They matter for fidelity and for the stricter-token test. Confirmed in the B20 errors reference, 13 Nov 2026.

## Fact 8: `createB20` is not a dependency

The factory decodes our call: version 0 returns a clean `UnsupportedVersion(0, ASSET)`. The valid version 1 fails with a generic revert on mainnet, Sepolia and Vibenet. It looks like an activation gate we cannot pass.

We do not depend on it. We deploy our own test tokens on Sepolia. If Base later opens the factory on testnet, the test tokens can be replaced with real B20 tokens without changing the escrow or the gate.

## Fact 9: `isAuthorized` never reverts, and an unknown BLOCKLIST authorizes everyone

Verified 14 Nov 2026 by read-only `eth_call` on Base Sepolia, and confirmed against Base's `IPolicyRegistry` reference.

Base's own words on `isAuthorized`: "Never reverts. A malformed ID returns false; a well-formed unknown ID is an empty set (ALLOWLIST and UNION return false, BLOCKLIST and INTERSECT return true)."

Measured on Sepolia, registry `0x8453000000000000000000000000000000000002`:

| policyId | policyExists | isAuthorized(id, anyAccount) |
| - | - | - |
| 0 | true | true (ALWAYS_ALLOW sentinel) |
| 1 | false | true |
| 2 | true | true |
| 5 | false | true |
| 999 | false | true |
| 123456789 | false | true |
| 4294967295 | false | true |

Every id tested returned true, including ids that do not exist. The reason is in the id format: the type is encoded in the id, and these all decode to BLOCKLIST. An unknown BLOCKLIST is an empty set, and nobody is blocked, so everybody is authorized.

Two consequences, both load bearing.

**1. Our gate cannot fail closed on the registry.** `isAuthorized` never reverts, so the try/catch around it never fires. CORRECTION, added during the Phase 1 build on 14 Nov 2026: the catch cannot fire on a codeless address either, for a second reason. A call to an address with no code succeeds with empty return data, and the ABI decode failure escapes the catch as a revert in the caller. The gate therefore checks `code.length` on both the token and the registry explicitly before the try/catch and returns Unverified when either is zero. Without that check the fail-closed design was broken in exactly the case it existed for, and a unit test caught it. Fail closed is still correct and still needed, but the registry is not what triggers it.

**2. A wrong policy id fails silently, in the permissive direction.** If CRWVc's receiver policy is set to an id that does not exist, a typo, a stale value, or an id created on the wrong network, `isAuthorized` returns true. The refusal demo then silently becomes a success demo. Nothing reverts. Nothing warns. The failure shows up live, on camera, as a claim that should have been refused going through.

So `policyExists(id)` is a required pre-flight gate, not a nice-to-have. Selector `0x330f5637`. Phase 4 must assert all three of these before any token is pointed at the policy:

- `policyExists(id)` is true.
- `isAuthorized(id, demoRecipient)` is **false**. This is the only place in the whole build where we have ever seen the registry say no, and if it does not, there is no demo.
- `isAuthorized(id, someOtherAccount)` is true. This proves it is a working BLOCKLIST with one member, not a broken policy that refuses everybody.

Until those three reads pass, the refusal path is unproven. As of 14 Nov 2026 we have never observed this registry return false for anything.

### Selectors confirmed from Base's reference on 14 Nov 2026

- `createPolicy` `0xca5d55f6`
- `createPolicyWithAccounts` `0xa2d3044f`
- `createCompositePolicy` `0x6fdd1491`
- `updateBlocklist` `0x5c4e51b8`
- `updateAllowlist` `0x3388fb5b`
- `isAuthorized` `0x55a1179e`
- `policyExists` `0x330f5637`
- `policyAdmin` `0x09dd0a47`

Registry errors worth knowing: `PolicyNotFound` `0x720caa4f`, `Unauthorized` `0x82b42900`, `IncompatiblePolicyType` `0xf1011ef5`, `ZeroAddress` `0xd92e233d`. `updateBlocklist` on an ALLOWLIST policy reverts with `IncompatiblePolicyType`, so the demo script must create a BLOCKLIST, type 0.

## Fact 10: the public Sepolia RPC cannot be used to index events

Measured 14 Nov 2026 against `https://sepolia.base.org`.

`eth_getLogs` with a wide range returns:

```
{"code":-32614,"message":"eth_getLogs is limited to a 200 range"}
```

A pinned 200-block range succeeds and returned 2689 logs. Base Sepolia has roughly 2 second blocks, so 200 blocks is about six and a half minutes of history per request.

The plan said the UI builds its gift lists from `GiftCreated`, `GiftClaimed`, `GiftRefused`, `GiftRefunded` and `GiftCancelled` logs. On this RPC that would need one request per 200 blocks since deployment. After a single day that is over two hundred sequential requests on every page load, against a rate-limited public endpoint, before the user sees anything. It does not work.

This was adopted on a reviewer's advice without testing the RPC. Testing it killed it. The read path is now indexed view calls, see Fact 11.

Events are still emitted and still matter. They are the audit trail a judge reads on the explorer, and they are how the demo proves the refusal happened. They are just not the UI's list source.

## Fact 11: the escrow needs per-user indexes

Because the event read path is not viable on the public RPC, and because looping over every gift ever created is an unbounded view call, `GiftEscrow` keeps two index arrays:

```solidity
mapping(address => uint256[]) private sentGiftIds;
mapping(address => uint256[]) private receivedGiftIds;
```

`createGift` appends the new id to both. `getGiftsBySender` and `getGiftsByRecipient` return only that user's ids, and the UI multicalls `getGift` for each. Bounded by one user's gift count, not by the whole contract. One `eth_call`, no block range, no rate limit problem.

## Fact 12: TRANSFER is pause feature 0, and the executor scope covers msg.sender on every path

Confirmed 14 Nov 2026 from Base's constants reference and roles-and-pause page, the build-time check that Phase 1 Step 1.3 requires.

Base's own enum:

```solidity
enum PausableFeature {
    TRANSFER, // bit 0
    MINT,     // bit 1
    BURN,     // bit 2
    SEIZE     // bit 3
}
```

So `isPaused(0)` is the transfer pause, as the plan assumes. `ALL_FEATURES_PAUSED` is 15. A paused operation reverts `ContractPaused(feature)` naming only the blocking feature, which matches the error our test token declares.

The three scope constants on the constants page match the plan byte for byte:
- TRANSFER_SENDER_POLICY `0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5`, consulted for `from`.
- TRANSFER_RECEIVER_POLICY `0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363`, consulted for `to`.
- TRANSFER_EXECUTOR_POLICY `0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8`, consulted for `msg.sender` on every transfer entrypoint, including plain `transfer`, since Denim. Our gate checks the executor scope for exactly that account.

Two Denim-era facts that do not change the build but are recorded so nobody re-litigates them:

1. Bit 63 of a policy id is an invert flag. `isAuthorized` returns the opposite of the policy result when it is set. We control every id we use and none has bit 63 set, so the fail-open analysis in Fact 9 stands for our ids.
2. A transfer that credits the token's own address reverts `InvalidReceiver` since Denim. No path in our contracts sends tokens to a token address.

## What none of this changes

- Two contracts. Still two.
- Four screens. Still four.
- No NFT, no wrapper, no token launch. Unchanged, and now better supported.
- Reading the real onchain policy instead of mocking it. Still the differentiator, and Fact 2 shows why it is not cosmetic: a mock that returns false silently would let us ship the stranding bug and never notice.
