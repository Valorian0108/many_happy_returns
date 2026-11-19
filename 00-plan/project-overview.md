Project: Many Happy Returns (Base Stocks Maxxing Season entry)
Track: Meme and Community Economies, Track 1, idea 1.4 Giftable stock collectibles
Core idea: Gift stock tokens with cartoon characters in the UI, with a real eligibility check and a clean refund

What it is
A user sends a stock token to another user. The frontend shows a cartoon character tied to that stock instead of a plain token icon. The recipient claims it. If the claim is refused because the recipient is not eligible, the sender gets the token back.

Why
Base asked for new ways to organize memes and communities around stocks. The cartoon character is the gift's identity. A plain token transfer is boring. A gift with a character, a message and a date is something people actually send. The eligibility gate is what makes handing a stock token to someone else safe.

What we are not building
No NFT wrapper. No collectible burning. No lending. No indexes. No prediction markets. No trading agents. No feed. No leaderboard. No social graph. The stock token is the asset. The cartoon image is just the UI layer.

Network
Base Sepolia, chain 84532. Testnet only. The user has ruled out mainnet. No stock tokens exist on Sepolia, so we deploy five ERC-20 test tokens with the B20 policy surface and point them at real policies in the real Sepolia PolicyRegistry. The contract logic is the mainnet logic. The only substitution is the issuer.

Folder structure
00-plan - COMPLETE-BUILD-GUIDE.md is the master spec and the source of truth. Also project-overview.md, build-phases.md, partner-research.md, and decision-log.md.
01-foundation - contracts and data model
02-ui - interface walkthrough and screen list
03-features - gifting, eligibility, refunds
04-tokens - supported stocks, network choice, and b20-technical-facts.md

The log
00-plan/decision-log.md is the memory of the project. Every approved decision, every finding that changed the plan, and every external review verdict is dated there. If a later entry contradicts an earlier one, the later one wins. Read it before changing a decision.

Files added 13 Nov 2026
00-plan/partner-research.md - what all six partners actually offer, and the verdict that we integrate none of them.
00-plan/decision-log.md - the dated decision and findings log.
04-tokens/b20-technical-facts.md - five facts about B20 tokens found in partner repos, plus the verified registry and selector facts.

Corrections made 13 Nov 2026
The claimGift spec had a fatal bug. A refused claim reverted, which undid the Refused status and stranded the gift in escrow with no refund path. Fixed to record the refusal and return false.
The network plan targeted Base mainnet. The user has ruled out mainnet. Changed to Base Sepolia with five test tokens and real Sepolia policies.
CRWVc was mislabelled as CrowdStrike. It is CoreWeave.
The eligibility design called isAuthorized on the token and hardcoded policy 5. Both were wrong. isAuthorized lives on the registry, and the token exposes policyId per scope. Fixed.
Unlock and expiry shared one date, which made the claim window zero length. Split into two dates.
Eligibility failed open when the policy read reverted. Changed to fail closed.
The guide said a frontend load could expire a gift. It cannot. Refund now accepts a Pending gift past expiry in one transaction.
The guide did not answer who owns the tokens before acceptance. Added explicit custody copy and a README section.
Whitelist mode bypassed the token policy. Removed.
The timeline said four weeks. Nov 13 to Dec 5 is 22 days. Corrected.
