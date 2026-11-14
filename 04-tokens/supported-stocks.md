Supported stock tokens

Start with a hardcoded list. The app only supports these tokens.

NVDAc - NVIDIA
MSTRc - MicroStrategy
AAPLc - Apple
TSLAc - Tesla
CRWVc - CoreWeave

Correction, 13 Nov 2026: this file previously said CRWVc was CrowdStrike. That was wrong. CRWV is CoreWeave. CrowdStrike trades as CRWD and is not in our list.

Network

Rewritten 13 Nov 2026. This build is testnet only. Base Sepolia, chain 84532.

No B20 stock tokens exist on Sepolia. We deploy five ERC-20 test tokens with these symbols. They implement the B20 policy surface and point at real policies in the real Sepolia PolicyRegistry.

Full reasoning in testnet-vs-mainnet.md.

Mainnet addresses, reference only

These are the real Coinbase-issued B20 tokens. They are not deployed to Sepolia and are not used by this build.

- NVDAc 0xB20000000000000000000078ee7ce2fE4908108C
- MSTRc 0xb2000000000000000000004884b426556b92883d
- AAPLc 0xb200000000000000000000C2e324d24d7eEcd1fb
- TSLAc 0xb2000000000000000000001e800a7f5189430cD0
- CRWVc 0xB200000000000000000000F111184A74720787E6

If the build is ever moved to mainnet, these addresses replace the test tokens. The contract code does not change.

Test token requirements

Each test token must implement:

- ERC-20: transfer, transferFrom, approve, balanceOf, totalSupply, allowance, decimals, symbol, name.
- decimals returns 8.
- policyId(bytes32 scope) returns uint64. Selector 0xdb3de624. This must be the exact name and type, not policyID.
- isPaused(uint8 feature) returns bool. Feature 0 is TRANSFER. Selector 0xbc61e733.
- uiMultiplier() returns uint256. Starts at 1e18, but NVDAc on mainnet is currently 1.00053793957637e18 (measured 14 Nov 2026), so the frontend must read it live, never assume. Selector 0xa60bf13d.
- Transfer enforcement for the three scopes: sender, receiver, executor. A blocked transfer reverts with `PolicyForbids(bytes32 scope, uint64 policyId)`, selector `0xa43fec12`. A paused transfer reverts with `ContractPaused(uint8 feature)`, selector `0xfd8c4245`, feature 0. It does not return false. This matches B20 behaviour.
- A mint function for the deploy script, restricted to the deployer.
- An admin setter for the policy ids, restricted to the deployer, so the demo can point one token at a blocklist.

Not required for the demo: batchMint, announcements, extra metadata, supply cap, seize, burn.

Policy setup

Create these policies in the real Sepolia registry at 0x8453000000000000000000000000000000000002:

- Policy 0 is not created. It is the ALWAYS_ALLOW sentinel built into the registry. Use it for sender, receiver and executor on the four success tokens.
- One BLOCKLIST policy for CRWVc's receiver scope, with the demo recipient already on it. Use `createPolicyWithAccounts(admin, 0, [demoRecipient])`. The selector is `0xa2d3044f`. Policy type 0 is BLOCKLIST, 1 is ALLOWLIST, 2 is UNION, 3 is INTERSECT. Confirmed in Base's `IPolicyRegistry.sol`.
- Record the returned id. Do not hardcode 5 or any small number. The id encodes the type in the top byte and a counter in the low byte, so a BLOCKLIST id has a zero top byte but not a predictable value.

The token stores the ids. The gate reads them from the token at claim time. Nothing is hardcoded in the gate.

Amounts

Escrow raw token units, never share counts. A corporate action moves the display multiplier and never the raw balance, so a split cannot break an unclaimed gift. The frontend converts a share count into raw units using uiMultiplier before calling the contract.

The test tokens default to multiplier 1e18. The code must still read it, not assume it. On Sepolia, set at least one token's multiplier to a non-1 value, because NVDAc on mainnet is currently 1.00053793957637e18 and the conversion path must be proven against a real non-1 multiplier before the demo.

Funds

No real money. Testnet ETH only, from a faucet. The demo gifts test tokens that have no value.

The demo still needs three funded wallets: the admin/deployer, a sender and a recipient. All three can be locally generated test wallets.
