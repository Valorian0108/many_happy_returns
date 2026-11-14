Contracts we need

1. GiftEscrow
Holds a token while it is being sent to a recipient. Stores sender, recipient, token address, raw amount, unlock date, expiry date, message and status. Handles create, claim, refusal, cancel, expiry and refund.

2. EligibilityGate
Checks whether a transfer is allowed. Reads the token's policy ids and asks the real PolicyRegistry. Checks the sender, receiver and executor scopes, plus the transfer pause flag. Returns a refusal code, never a sentence. Fails closed on an unreadable token. Also holds an app-level admin blocklist that can refuse on top of the token policy, never instead of it.

3. Five test tokens, testnet only
ERC-20 contracts deployed to Base Sepolia to stand in for the stock tokens that do not exist there. They implement the B20 policy surface and point at real policies in the real Sepolia registry. They revert at transfer time with the real `PolicyForbids` and `ContractPaused` errors, the way a B20 does. The full fidelity spec is in `00-plan/COMPLETE-BUILD-GUIDE.md` section 4. They are not part of the product on mainnet.

4. Test fixtures, local only
`MockPolicyRegistry`, `StricterTestToken` and `FrozenTestToken`. The mock answers `isAuthorized` from a mapping and can flip between calls. The stricter token adds a recipient-only revert the gate does not model. The frozen token blocks every outbound transfer. Together they prove the bounded failure and the issuer limit. None is deployed to Sepolia.

That is it. Two product contracts plus the test fixtures. No wrapper. No NFT. No quest factory. No treasury.

Data model
Each gift needs: sender, recipient, token address, raw amount, unlock date, expiry date, message, status (pending, claimed, refused, refunded, cancelled), and a refusal code that is set only when the status becomes Refused. "Expired" is a UI badge derived from the expiry date, not a stored status.

Each eligibility check needs: token address, three policy ids, three accounts, result, code.
