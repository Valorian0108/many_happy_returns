# Many Happy Returns

A gift shop for demo stocks on the Base Sepolia testnet. You wrap stock tokens as gifts, send them to another wallet, and the person opens them when you allow. If they never open the gift, the stocks go back on your shelf. Built for the Base Stocks Maxxing Season hackathon, Meme and Community Economies track, idea 1.4: giftable stock collectibles.

Demo stocks. Not real shares.

## What this is

Five demo stock tokens live on Base Sepolia. They are ERC-20 tokens with cartoon characters in the interface and the same policy surface as real permissioned stock tokens. You can send one to a friend as a gift, with a message, an open date and an offer end date. The friend claims it or refuses it. Every step checks both wallets against the token's real policy before anything moves, and every refusal has a plain sentence explaining it.

The shop is the joke and the joke never bends a fact. The interface talks like a small gift shop: your shelf, the counter, the pickup counter, receipts. Dates, custody and refunds stay literal.

## What you can do

- Take a free pile of demo stocks from the shopkeeper, once a day.
- See the stocks you hold on your shelf, sized by how much you hold.
- Wrap and send a gift: pick the stock, the amount, the recipient wallet, when they can open it, when the offer ends, and a note of up to 280 bytes that travels inside the gift.
- Open gifts waiting at your pickup counter, or refuse them.
- Cancel a gift that has not reached its open date yet.
- Take your stocks back after a refusal or after an offer expires unopened.
- See every gift you sent as a receipt with its true state: wrapped, unboxed, refused, cancelled, returned, expired.

## Who holds the stocks, in plain words

- Before you send: the stocks are in your wallet.
- While a gift waits: the GiftEscrow contract holds them. Not you, not the recipient. Nobody can touch them.
- When they open it: the tokens move to the recipient.
- When they refuse it, or the offer expires: the tokens are recoverable by you, the sender, in one transaction.
- Cancel is only possible while the gift is still waiting and has not reached its open date.

## Eligibility, honestly

Before a gift is created and before it is claimed, the EligibilityGate contract asks the token's policy whether both wallets are allowed. The policy is real: the five demo tokens point at policy id 206 in the live Sepolia policy registry. If a wallet is blocked, the gift is refused with a code, and the app turns the code into a plain sentence. Refusals never strand tokens: a refused gift records its state and the sender can take the stocks back. The gate fails closed: if the policy cannot be read, the answer is no.

One proven example lives on the ledger: a wallet on the CRWVc receiver blocklist was refused with the stored reason ReceiverBlocked, and the tokens returned to the sender.

## Contracts on Base Sepolia

Canonical deployment set 3, all verified on the block explorer.

- GiftEscrow: 0x54674dfc3AD8dCf08AA9266F3ccd46a71E87ad38
- EligibilityGate: 0xa9f0A60710499Fee6186e2Fed549cb2D8159600c
- TestFaucet: 0x5CCeA7811349d19C6d6c1C26bef46b415B6b1d20
- NVDAc: 0x565dC12333aa238667fD6eE54b9301680Cc3AcA3
- MSTRc: 0x514770F1955D9cC36519DDEFCCebB99BcA06F2B9
- AAPLc: 0x2a0E9765B523045207A4bD40F00778A03026D340
- TSLAc: 0x082fF8DaF58be3D8C427765856cF86F1518A527A
- CRWVc: 0x60205dcABa6E616F82589b453fB7942a247083E0

## The demo stock tap, and its limits

The TestFaucet gives each wallet a fixed pile of 2 shares of each token, once per day, from a box stocked with 40 of each. It hands out tokens only, never ETH. Only the shop owner can refill or recover it.

Disclosure: the faucet cannot bypass token policy. A wallet blocked by a token's receiver rules gets no tokens from the faucet either, and the app shows a generic message because the tap does not expose which token or which rule refused. This was proven live: a blocked wallet was correctly refused by the CRWVc policy even through the faucet.

## How it is built

- Contracts: Solidity 0.8.20, Hardhat 2.29.2, 81 passing unit tests.
- Frontend: Next.js 14 App Router, React 18, plain JavaScript, viem 2, wagmi 2, RainbowKit 2, Tailwind v4.
- Design: v6 brutalist gift shop. Square corners, 4px ink borders on cards, hard diagonal shadows, one loud colour (safety orange) reserved for action keys. Fredoka for display, Nunito for body. Warm palette: apricot field, warm white surface, cocoa ink, teal and amber accents.

## Run it locally

Contracts:

1. `cd contracts && npm install`
2. Copy `.env.example` to `.env` and fill in your own keys and RPC URL. Never commit it.
3. `npx hardhat test` runs the full suite.

Frontend:

1. `cd frontend && npm install`
2. `npm run env:sepolia` points the app at the canonical Sepolia addresses above.
3. Optionally add a WalletConnect project id in `.env.local`. Local development works without it; phone wallets need it.
4. `npm run dev` and open http://localhost:3000.

## Honest status, 17 Nov 2026

- Contracts deployed and verified on Base Sepolia. The full gift lifecycle was proven live with real wallets: created, claimed, refused, cancelled, refunded, expired, and a policy-blocked refusal with the tokens returned.
- The faucet is live and proven, including the cooldown and the blocked-wallet refusal.
- The brutalist v6 restyle just landed. The pages all load, but the design QA scans and contrast tables from v5 do not carry over and a re-run is pending.
- Public deployment is pending.
- The demo video and submission are pending. The hackathon runs to Dec 5 2026.

## Where the memory lives

`00-plan/decision-log.md` is the project's memory. Every approved decision and every finding that changed the plan is dated there, newest first. If two entries disagree, the later one wins. `00-plan/COMPLETE-BUILD-GUIDE.md` is the master spec. `00-plan/copy-pass-lane-b.md` holds the approved wording of every sentence in the app.
