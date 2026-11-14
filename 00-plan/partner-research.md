# Partner research

Researched 13 Nov 2026. Source: base.org/stocksmaxxing plus each partner's own site, docs, and public contract repos.

## Confirmed partner list per track

Track 1, Meme and Community Economies, 7 partners:
Base, Stonks Exchange, o1 Exchange, Feel.cash, Bankr, Hydropump by Hydrex, BaseStonk

Track 2, Agentic Stock Finance, 3 partners:
Base, Bankr, BaseStonk

Track 3, Programmable Stock Markets, 3 partners:
Base, Bankr, BaseStonk

Support groups exist as Telegram links on the hackathon page. Base says: "Partner tracks, rewards, and support are offered and administered under each partner's terms." Base has published no partner prize amounts.

## What each partner actually offers

### Stonks Exchange (thestonks.exchange)
A launchpad. "A launchpad where every coin is priced in a share, not in a coin."

You launch a fixed-supply 1B memecoin paired against a B20 stock token as the quote asset. Opens near $4,000 market cap on an Aerodrome Slipstream pool. LP locked forever with no withdraw path. Fee tiers 1/2/3 percent split creator versus platform. Platform share buys and burns $STONKEX.

Also has a FOMO leaderboard and KOL airdrops graded onchain by hold duration.

Contracts on Base mainnet: LauncherV2, FeeLockerV2, FeeSellerV2, TradeRouterV2, QuoterV2, SocialVaultFactoryV2, StonkQuoteRegistry2, StonkFeeSplitter, StonkDisperse.

Offers us: nothing. It is a token launch platform. We launch no token.

### Hydropump by Hydrex (hydrex.fi)
Also a launchpad. Permissionless token launch contracts on Base. Repo is public: github.com/hydrexfi/hydropump-contracts.

`launch()` deploys a fixed-supply ERC20, opens a pool against a whitelisted quote token, seeds five single-sided liquidity bands, locks every position forever. Fees split 75 percent to the creator's chosen use, 25 percent to the protocol which buys back HYDX.

Live addresses published. Deployed at Base block 51785877.

Offers us: nothing as a service. But its README is the single most useful technical document found in this research. See the B20 technical facts section below.

### BaseStonk (basestonk.xyz)
Also a launchpad. "Independent, non-custodial launchpad." No account, no login, no custody, user signs in their own wallet against verified contracts.

Site returned only its disclaimer footer on fetch, so no further product detail available.

Offers us: nothing. Same category as the other two.

### Feel.cash
A stock-paired coin launchpad with a live iOS and Android app (App Store id 6761082480, zero ratings as of earlier research). Runs trader prize campaigns.

Offers us: nothing. Same category.

### o1 Exchange (o1.exchange, docs.o1.exchange)
A trading terminal. Four products: Launchpad, Terminal, Swap, Stake. Swap is meta-aggregated across venues. Launchpad is anti-snipe, built on a Uniswap v4 hook. Stake is O token to wstO. Backed by Alliance, Coinbase Ventures, a16z speedrun.

Offers us: aggregated swap routing. We do no swapping. Not needed.

### Bankr (docs.bankr.bot)
Infrastructure for AI agents that fund themselves. The most substantial developer platform of the six.

Wallet API at api.bankr.bot:
- GET /wallet/me: wallet info, socials, club status
- GET /wallet/portfolio: token balances, PnL, NFTs
- POST /wallet/swap-quote, /wallet/swap: EVM, Solana, cross-chain
- POST /wallet/transfer, /wallet/sign, /wallet/submit
- POST /wallet/x402-pay

Agent API: natural language prompts to an AI agent that executes on your behalf. Submit prompt, get jobId, poll to completion.

Also: x402 Cloud for paid API endpoints, LLM Gateway, CLI, Skills, Claude plugins.

Supported chains include Base, Ethereum, Solana, Robinhood Chain, Hyperliquid.

Offers us: three things we examined and rejected.

1. /wallet/portfolio returns balances and PnL. We get balances straight from RPC for free. We show no PnL. Not needed.
2. The Bankr wallet is an agent wallet, not the user's own wallet. Using it would mean gifts live in a Bankr account rather than the user's wallet. That is worse for a gifting product where custody clarity is the entire point. Rejected.
3. Bankr Skills is the path giftedstock already took. giftedstock is our direct competitor, built as a Bankr skill, and shipped with no eligibility check, no expiry, no refund. Copying that path means competing on their ground. Rejected.

Rate limits worth knowing: write endpoints capped near 10 requests per minute per IP.

## The pattern

Five of the seven Track 1 partners are launchpads: Stonks Exchange, Hydropump, BaseStonk, Feel.cash, and o1 Exchange's Launchpad product. All five do the same core thing, which is letting you launch a memecoin priced against a B20 tokenized stock.

That tells us what Track 1 partner prizes are probably for. Those partners make money when teams launch tokens on their platforms. Their prizes most likely reward teams that launch with them.

We launch no token. The site says explicitly: "Launching a token is optional."

Honest read: we are not a natural fit for any partner prize in Track 1. We are competing for Base's own track pool and for the build-in-public award. That is fine, but we should not plan around winning partner money we are not positioned to win.

Do we launch a token to chase partner prizes? No. That is feature creep, it contradicts the no-token decision already logged, and it would dilute a build whose strength is that it does one thing properly.

## Does any partner solve a problem we have

No. Checked against every need in the build:

| Need | What we use | Partner alternative | Verdict |
| --- | --- | --- | --- |
| Stock token data | Coinbase Tokenized Stocks API | none | no partner offers this |
| Wallet connection | RainbowKit, user's own wallet | Bankr agent wallet | worse, custody leaves the user |
| Balances | direct RPC reads | Bankr /wallet/portfolio | redundant |
| Blockchain RPC | Base public RPC | none | standard |
| Hosting | Vercel | none | standard |
| Eligibility | direct read of B20 policy registry | none | no partner exposes this |
| Swapping | not needed | o1 Swap, Bankr swap | we do not swap |
| Artwork | not designed yet | none | no partner offers this |

Conclusion: the build stays self-contained. No partner integration. This is now a researched conclusion rather than an assumption.

## What the research did give us

Not a service. Two technical facts that change our contract design and our network plan. Both came from the Hydropump public README, corroborated by Stonks Exchange's about page.

Logged in full at `04-tokens/b20-technical-facts.md`.

Summary of what changed because of this research:
1. B20 tokens are native precompiles with no bytecode. They cannot exist on Base Sepolia. The testnet plan needed rewriting.
2. A blocked B20 transfer reverts instead of returning false. Our claimGift spec had a fatal bug where the refused status was written and then reverted away, stranding the gift forever. Fixed.
3. approve is not policy gated, so a successful approval proves nothing about the transfer that follows. We now check the sender at create time too.
4. Splits move the multiplier, never raw balances. Our escrow holds raw units, which is correct and split-safe, but the UI must display through the multiplier.

Findings 2 and 3 are bug fixes. Finding 1 forces a network decision. Finding 4 is a UI requirement.
