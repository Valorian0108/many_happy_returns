# Copy pass, Lane B: the shop tells the joke

Status: DRAFT for line-by-line approval. Nothing here is implemented until the user rules on each line.

Rulings already made (decision log 42): Lane B is the voice, the adopt list is approved, gate 16 is reversed for the send flow only (the receipt), the screenshot nudge is skipped. The one open question is the primary button colour; my answer is at the bottom.

## Rules of record for this pass

1. A joke may never bend a fact. Dates, amounts, custody sentences, refusal sentences, refund sentences and the footer stay literal.
2. The banned-word list is untouched: escrow, contract, registry, policy, gas, revert, transaction hash, chain, testnet, mainnet, precompile, decimals, raw units. The two approved exceptions (footer, network note) stay verbatim.
3. The shop is the bit and never explains the bit. Deadpan, warm, no winking at the camera, no degen slang.
4. Status words stay true. A badge may be charming but must not misdescribe the state.
5. Navigation words stay plain. Voice lives in kickers, empty states, hints and placeholders, never in wayfinding.

## The copy table

KEEP means the line stays exactly as it is. Each PROPOSED line needs your yes or no.

### Badges (lib/format.js)

| Where | Current | Proposed | Note |
|---|---|---|---|
| Pending badge | waiting | wrapped | True: the gift is wrapped and waiting. Short enough for the pill. |
| Claimed badge | claimed | unboxed | True: they opened it. |
| Refused badge | refused | KEEP | refusal is a precise state; "bounced" would be false, "rejected" harsher than reality |
| Returned badge | returned | KEEP | accurate, and the solid black pill already carries the weight |
| Cancelled badge | cancelled | KEEP | accurate |
| Expired badge | expired | KEEP | clearest word for the mechanics; the joke lives in the sentence below it, not the pill |

### Home

| Where | Current | Proposed | Note |
|---|---|---|---|
| Shelf connect note | Connect your wallet to see the stocks you hold. | Connect your wallet to see your shelf. | lighter, same fact |
| Shelf empty | No stocks in your bag yet. Gifts that arrive land here. open your inbox | Your bag is empty. Gifts that arrive land here. open your inbox | "bag" already shop voice; tighten |
| Gifts-for-you empty | No gifts waiting for you. | Nothing at the pickup counter yet. | ties to the inbox rename |
| Sent empty | You haven't sent any gifts yet. send a gift | No gift has left the shop with your name on it yet. send a gift | deadpan shop voice |
| Section titles | Your stocks / Gifts for you / Gifts you sent | KEEP | clarity beats flavour on titles |
| Kickers | aisle 01 / aisle 02 / aisle 03 | KEEP as words | visual change only: all caps, wider letter spacing, chunkier (approved adopt item) |
| Door links | open your inbox / see it in sent / send a gift | KEEP | wayfinding |

### Send page

| Where | Current | Proposed | Note |
|---|---|---|---|
| Kicker | the counter | KEEP | already perfect |
| Title | Send a gift | KEEP | wayfinding |
| Stock label | Which stock | What are you gifting | same question, shop voice |
| Amount label | How many shares | KEEP | numeric field, clarity |
| Amount hint | You have 3 NVDAc. | On your shelf: 3 NVDAc. | shop voice, same fact |
| All of it | All of it | KEEP | already has voice |
| Unlock label | When can they open it | KEEP | plain and perfect |
| Unlock hints | Leave empty for straight away. / They can open it straight away. / They can open it on {date}. | KEEP all three | the inspector's "ruin the surprise" joke muddles the mechanic; rejected |
| Expiry label | When does the offer end | KEEP | |
| Expiry hint | Unclaimed stocks come back to you. | If they don't grab it, it goes back on the shelf. | inspector line, accurate, on-voice |
| Recipient label | Who is this for | KEEP | clarity |
| Recipient placeholder | Their wallet address, 0x... | KEEP | must stay literal; wrong address is the real risk |
| Note label | Add a note (optional) | Tuck a note inside (optional) | shop voice, meaning unchanged |
| Note placeholder | Something they will read when they open it. | Say something nice. Or something else. They read this when they open it. | the emoji gag lives here, in text that can never be sent by accident |
| Note hint | It travels with the gift. | KEEP | |
| Byte counter | 0 / 280 | KEEP | functional |
| Submit button | Send the gift / Sending... | Wrap and send / Wrapping... | the shop wraps; "checkout" and "purchase" are banned by the custody ruling |
| Refusal sentences (sendSentence) | all | KEEP all | clarity domain |

### The receipt (new, gate 16 reversed for this flow only)

Shown after createGift confirms, instead of the silent redirect home.

- Shape: monospace body, dashed tear line across the top, hard ink border, flat paper white, no rounding on the inner block. One loud element: a fake barcode drawn in CSS bars.
- Header: MANY HAPPY RETURNS, then "thank you for shopping".
- Itemised line: {amount} x {symbol} ....... gifted
- Wrapped on {send date}.
- Pickup for {short recipient address}.
- The note, if any, in the cursive style: "{message}".
- Bottom line, small and plain: Demo stocks. Not real shares.
- One key: "Back to the shelf" takes the user home.
- No share button, no screenshot nudge, no confetti. The receipt is the screenshot.
- Claim success stays silent as today: the envelope opening in the list is that feedback. The reversal covers sending only.

### Inbox

| Where | Current | Proposed | Note |
|---|---|---|---|
| Kicker | your mailbox | the pickup counter | the rename; nav word "inbox" stays plain |
| Title | Inbox | KEEP | wayfinding |
| Section kicker | waiting | on the counter | |
| Section title | Waiting for you | KEEP | |
| Loading | Opening your mailbox. | KEEP | |
| Empty (also hosts the faucet button) | No gifts waiting for you. | The pickup counter is empty. Awkward. | inspector's line; tamer alternative: "The pickup counter is empty. For now." Pick one. |
| Claim button | Claim | KEEP | core action, must be unmissable |
| Locked code note | This gift unlocks on {date}. | KEEP | clarity domain |
| Settled kicker/title | settled / Settled | KEEP | accurate |
| Claim modal | the moment / Open this gift / custody sentence / Open it / Opening / Not now | KEEP all | the custody sentence is locked clarity copy |
| Doorbell | A gift just arrived. Open your inbox. | KEEP | approved exception, urgency first |

### Sent

| Where | Current | Proposed | Note |
|---|---|---|---|
| Kicker | the other side of the counter | KEEP | already perfect |
| Title | Gifts you sent | KEEP | |
| Section kicker | sent | receipts | the rename |
| Section title | Everything you sent | KEEP | |
| Loading | Opening your sent gifts. | Opening your receipts. | matches the kicker |
| Empty | You haven't sent any gifts yet. send a gift | No gift has left the shop with your name on it yet. send a gift | same line as Home |
| Expired sentence | This gift expired unclaimed. You may be able to take the stocks back. | KEEP | decision 40 wording, accuracy domain |
| Refund / Cancel buttons | Refund / Cancel | KEEP | must be unambiguous |
| Refusal sentences (claimSentence) | all | KEEP all | clarity domain |

### Faucet, footer, network note, top bar

| Where | Current | Proposed | Note |
|---|---|---|---|
| Faucet sentence | These are demo stocks for testing. Take a small pile of each, once a day. | The shopkeeper keeps a pile of demo stocks behind the counter. Take a small bag of each, once a day. | facts identical: demo, fixed pile, once a day |
| Faucet button labels | Get demo stocks / Check your wallet / Stocks on the way / More demo stocks on {date} | KEEP all | accurate and clear |
| Footer | Demo stocks. Not real shares. | KEEP verbatim | locked disclosure |
| Network note | You are on {name}. Switch to Base Sepolia to keep going. | KEEP verbatim | locked exception |
| Nav, connect, disconnect | home / send a gift / inbox / sent / Connect wallet / Disconnect | KEEP | wayfinding |

## Approved visual items carried with this pass (structural, no palette change)

1. Price-tag corner on stock tiles: torn tag with a punched hole, flat vector, ink outline, one small SVG or CSS shape.
2. Ticker flex on the gift card: symbol set larger and bolder than today, amount framed like a receipt line.
3. Chunkier kickers: all caps, wider letter spacing, same font and colour.
4. Note styling on cards: the message in quotes, cursive system stack (no third webfont), ink colour.

## The open question: primary button colour

RULED 16 Nov 2026 (decision 44): C1 safety orange #ff6700 with ink text, plus the full brutalist restyle, orange as the loud colour. Teal demoted to secondary accent. The analysis below is kept for the record.

The inspector asked whether one loud committed colour for primary buttons is in or out of the frozen scope. My answer:

- Technically in scope and cheap: every key is one component, one variant line.
- But I recommend KEEPING TEAL. On the peach field, teal is the complementary pop and is already the loudest chromatic element on the page. Safety orange sits next to our amber and cherry and would muddy them; hot magenta sits next to the peach and would fight it. Either new hue also reopens locked v5: a new token, new contrast measurements, and a re-run of the design QA scans, days before submission, for one variable of loudness.
- The loudness the inspector wants arrives with the receipt, which is a genuinely new visual artifact, not a recoloured button.
- If you still want louder: the only zero-risk move is promoting the existing amber token to primary (ink on amber is already measured at 8.7:1) and demoting teal to secondary. My advice against: amber currently means "waiting" in badge language, so primary keys and waiting badges would rhyme and confuse.

Three options, pick one: (a) keep teal, recommended; (b) amber promoted, zero new tokens, badge-rhyme caveat; (c) new loud hue, reopens v5 and re-QA, I advise against.

## Rejected from the inspector lists, with reasons (for the log)

Card tilts (retired rule), holo foil (decision 10, no gradients), joke footer (locked disclosure), real-person mascot names (legal, and the cast sheet is parked), checkout/purchase language (custody clarity), prefilled joke message (sends by accident), full brutalist restyle (risk and cost weeks out), degen badge renames like "stonks acquired" (Lane A, dead voice), "bounced" badge (false), share/screenshot nudge (undercuts the deadpan).
