# Network plan

Rewritten 13 Nov 2026. The user has instructed that this build cannot use mainnet. Every plan in this folder now targets testnet. This file replaces the earlier mainnet version.

## Bottom line

Build and demo on Base Sepolia.

Chain ID 84532. RPC `https://sepolia.base.org`. Explorer `https://sepolia.basescan.org`.

No mainnet deployment. No real money. No real stock tokens.

## Why Sepolia and not Vibenet

Vibenet exists. Chain ID 84538453, public faucet, and Base lists B20 as live there. It is an experimental preview network, and Base warns that state may be reset without notice. A demo that can lose its state is not a safe target.

Sepolia is the normal Base testnet. Wallets, RainbowKit, viem and block explorers all support it without custom configuration.

Vibenet stays on the table only as an optional experiment. It is not the target.

## What is real on Sepolia

- The chain, the wallets, the transactions and the block explorer.
- The PolicyRegistry at `0x8453000000000000000000000000000000000002`. This is the real precompile, not a stub. It has its own policy state, separate from mainnet.
- Policy creation. `createPolicy` executes and returns a new policy id. The call is permissionless, as Base's source says. This is confirmed by `eth_call`, not yet by a mined transaction.
- Policy membership. `updateBlocklist` rejects a non-admin caller and accepts the admin.
- Policy decisions. `isAuthorized` returns real answers, including the invert-bit fail-closed case.
- Our two contracts and the full gift flow.

## What does not exist on Sepolia

- NVDAc, MSTRc, AAPLc, TSLAc and CRWVc. The addresses have no code.
- Any B20 stock token.
- A working `createB20` path. The factory decodes the call but the valid version fails with a generic revert on mainnet, Sepolia and Vibenet. We do not depend on it.

Coinbase's tokenized stocks API lists exactly one chain, 8453. There is no official testnet deployment.

## The one substitution

We deploy our own five ERC-20 test tokens on Sepolia:

- NVDAc, MSTRc, AAPLc, TSLAc, CRWVc.
- 8 decimals, same as the mainnet tokens.
- `policyId(bytes32)` returns a policy id per scope.
- `isPaused(uint8)` returns the pause state.
- `uiMultiplier()` returns the display multiplier. Default 1e18. NVDAc on mainnet currently returns 1.00053793957637e18, measured 14 Nov 2026, so set at least one Sepolia test token to a non-1 multiplier and make the frontend read it.
- Transfers enforce the same three policy scopes as a B20 token, so a blocked transfer reverts rather than returning false.

Each token points at policies created in the real Sepolia registry.

The escrow and the gate do not know whether the token is Coinbase-issued or ours. They read the same surface and ask the same registry. That is the point.

## What is real and what is ours

Real:
- The chain.
- The wallets.
- The token transfers.
- The PolicyRegistry.
- Every eligibility decision.
- The escrow, the refusal and the refund.

Ours:
- The five token contracts.
- The issuer policies attached to them.

We say this in the demo and the README. We never claim Coinbase blocked anyone. We are the issuer of the test tokens, and the block is a real policy on the real registry.

## The refusal demo

One test token, CRWVc, points its receiver policy at a real BLOCKLIST policy with the demo recipient on it. When that recipient tries to claim, the gate asks the real registry, gets false, and the gift is marked Refused with code 7, ReceiverBlocked. The sender refunds.

The other four tokens point at policy 0, the always-allow sentinel, so the success path works.

The app-level admin blocklist still exists, but it is additive. It never replaces the token policy. It is not the source of the demo refusal.

## Why the old mainnet plan is dead

The earlier version of this file argued that a testnet demo would mock the eligibility check, so mainnet was the only honest option. That argument was based on two mistakes.

First, it assumed the token itself answers `isAuthorized`. It does not. The registry does. The registry exists on Sepolia.

Second, it assumed a testnet token must fake the policy. It does not. Our test token points at a real policy in the real registry, so the decision is real. The only thing that is ours is the token contract and the issuer policy, which is exactly what a test issuer would control.

The user has also ruled out mainnet. The question is settled.

## Cost

Zero. Testnet ETH comes from a faucet. There is no token purchase and no mainnet gas.

## What still needs checking before deployment

Policy 0 has been checked on Sepolia, on 13 Nov and again on 14 Nov 2026. It returns true for arbitrary accounts, so it works as the allow-all sentinel for the four success tokens.

A second registry behaviour was measured on 14 Nov 2026 and it is not benign. `isAuthorized` never reverts, and an unknown policy id that decodes to BLOCKLIST returns true, because an empty blocklist blocks nobody. Ids 1, 5, 999, 123456789 and 4294967295 all returned true while `policyExists` returned false for several of them. A wrong policy id therefore fails open and fails silently. Full detail in `b20-technical-facts.md` Fact 9.

Still to check:

- Fund the admin wallet and two test wallets from a Sepolia faucet.
- Mine one `createPolicyWithAccounts(admin, 0, [demoRecipient])` BLOCKLIST transaction. Only ever simulated with `eth_call` so far.
- Then assert four hard gates before any token is pointed at the policy: `policyExists(id)` true, `isAuthorized(id, demoRecipient)` **false**, `isAuthorized(id, otherAccount)` true, `policyAdmin(id)` is the admin. The second is the one that matters. We have never observed this registry return false for anything, and the whole refusal demo rests on it doing so once.
- Confirm the test token's transfer enforcement reverts with `PolicyForbids(bytes32,uint64)`, selector `0xa43fec12`, when a blocked address is the receiver.
- Confirm `isPaused(0)` reads false from each test token.
- Read `policyId(TRANSFER_RECEIVER_POLICY)` back from CRWVc after setting it and assert it matches the recorded id, so a silent setter failure cannot reproduce the fail-open case.
- Read `uiMultiplier()` on each token and record it. Do not assume 1e18.

## Mainnet, if it is ever revisited

The contracts are network-agnostic. The only changes would be:

- Point the frontend at chain 8453.
- Replace the five test token addresses with the five mainnet B20 addresses.
- Read the policy ids from the real tokens instead of our test tokens.

One thing to verify first: the issuer policy must authorize the GiftEscrow contract as a receiver and as an executor. If it does not, gifts cannot be created or claimed, because the token's own transfer check would block the escrow. We have not verified this, and it is one of the reasons this build stays on testnet where we control the policies.

No contract rewrite. No interface change. The design was built around the real surface from the start.
