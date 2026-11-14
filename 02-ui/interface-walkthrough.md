Interface walkthrough: what the user sees and does

Screen 1: Home
User lands on the page. Connects their wallet. Sees their stock balances shown as cartoon characters. NVDAc shows as a cartoon Nvidia character. MSTRc shows as a cartoon Strategy character. Sees any incoming gifts waiting for them. Sees any gifts they sent that are waiting, refused, expired or returned.

Screen 2: Send Gift
User picks a stock from their balance. Picks a recipient by wallet address. Enters an amount in shares, which the app converts to raw units using uiMultiplier. Adds a message. Picks an unlock date, or chooses immediate claim, and an expiry date. Confirms. The stocks leave their wallet and are held in the gift.

A small panel answers the ownership question before signing: "Your stocks leave your wallet when you send. They stay in the gift until it is claimed. You can cancel any time before the unlock date, unless you chose immediate unlock. If the gift can't be claimed or it expires, you get your stocks back."

Screen 3: Inbox
Recipient opens the app. Sees gifts waiting for them. Each gift shows the cartoon image, who sent it, the message, the unlock date and the expiry date. The app checks eligibility before enabling Claim. If the answer is no, it shows one plain sentence picked for that screen: this gift is no longer available, it unlocks on a date, it expired, this wallet isn't allowed to hold this stock, transfers are paused, or we couldn't check this wallet. The contract's code stays in the event log.

Screen 4: Claim
Recipient clicks claim. The stocks move to the recipient if the check allows it. If not, the gift is marked refused, the sender can see it and get their stocks back, and the transaction still succeeds. The recipient sees "This gift can't be claimed." with the plain reason.

Refund and cancel
Sender opens the app. Sees gifts that were refused, or pending past expiry. A Refund button returns the stocks. Sees pending gifts before unlock with a Cancel button. After unlock, Cancel is gone and the recipient can claim.

Navigation
Top bar: logo, Home, Send Gift, Inbox, Connect wallet. No network badge. The wallet connector names the network itself.
Footer: links to terms and how refunds work.

Plain language
Nothing in the UI names the machinery. No escrow, contract, registry, policy, gas, revert, chain or testnet. Two exceptions: the wrong-network prompt, which has to name the network so the user can act, and one footer line on every screen, "Demo stocks. Not real shares.", because the public link shows these as holdings and a visitor cannot work that out alone. The full rule and the copy maps are in 00-plan/COMPLETE-BUILD-GUIDE.md section 5.

Cartoon images
Each token address maps to one cartoon image in the frontend. NVDAc shows the Nvidia cartoon. MSTRc shows the Strategy cartoon. The images are static files in the frontend, not onchain. They are the gift's identity, which is the meme angle for the track.
