# Liveness research

17 Nov 2026. Status: REPORT DELIVERED, AWAITING RULINGS.
This document proposes. It does not rule. Nothing here is built.

The complaint in one line: the shop looks like a document about a shop, not a shop.

---

## 1. What is actually wrong, proven from our own code

### 1.1 Every motion is a reaction. Nothing is alive on its own.

The stylesheet contains exactly five animations, and all five fire once, in response to something:

- `doorbell-pop`, 320ms, when a gift arrives.
- `medal-nudge`, 380ms, when a pointer hovers a shelf tile.
- `flap-lift`, 620ms, when a gift moves from waiting to settled.
- `seal-move`, 620ms, same moment, the seal on the flap.
- `modal-in`, 180ms, when the claim room opens.

There is no `animation-iteration-count: infinite` anywhere. Zero. When nobody touches the page, nothing moves. That is the literal definition of dormant.

### 1.2 The page is a column, and the room around it is empty.

`.wrap` is `max-width: 1000px; margin: 0 auto; padding: 0 24px`.

Measured consequences: on a 1440px screen the content is 1000px wide and 220px of flat field sits on each side. On a 1920px screen it is 460px on each side. Every page stacks in that one column: top bar, awning, cards. There are no zones, no side furniture, no floor, no wall. The eye reads a sheet of paper with a list on it, which is exactly the words used.

### 1.3 There is no environment.

The peach field is the whole world. No hanging sign, no shelf board, no window, no counter, no lamp, no clock, no plant. The shop metaphor exists in the copy and in a few objects (awning, envelope, postmark), but the space itself is blank.

### 1.4 Mobile is a shrunken desktop, not an app.

There are two breakpoints, 900px and 600px, and both only shrink things. No bottom navigation, no safe-area padding, no sticky primary action, no sheets. The top bar wraps its links under the wordmark. On a phone the page is the same document, narrower.

### 1.5 The token row is a form control, not an object.

On Send, the five stocks sit in a row of buttons above the form. That is a settings screen. Your bag idea is the correct shape: a bag object that holds the stocks and opens.

---

## 2. The principle that fixes it

There are two kinds of motion, and we only have the first.

Reactive motion answers a touch. It is already here and it works.

Ambient motion says the place is occupied. We have none.

Ambient motion will follow five rules, so it never becomes the dizzy screen we rejected before:

1. It lives on environment objects only: awning, hanging sign, lamp, ticker, bag handle, a character's blink. Never on the five coins as a group.
2. It is slow: four seconds or longer per cycle.
3. It is small: under 4px of travel or 2 degrees of rotation.
4. It carries no information. If it stops, you lose nothing.
5. It is zeroed by the existing reduced-motion block, and it never gates a task.

And one count: if you can count more than six moving things on a screen, it fails.

The shop then reads as a place that is open, not a page that is waiting.

---

## 3. Sources found, with license verdicts

### 3.1 Adopt

**Open Doodles, by Pablo Stanley.**
License: CC0 public domain. The site says "Free for Commercial and Personal Use. No need to credit, license, or anything."
What it gives: finished hand-drawn people and props as SVG. Loose ink line, one accent colour, transparent background. This is the closest thing to our brutalist hand-drawn grammar that exists for free.
Measured: `unboxing.svg` 86,742 bytes, `coffee.svg` 43,758, `sitting.svg` 54,781, `dog-jump.svg` 65,226, `plant.svg` 200,522. The plant is too heavy to ship. The rest are usable, lazy-loaded, and can be recoloured by editing the two fill values (`#000000` ink, `#FF5678` accent).
Caveat: raw SVG is heavy because the path precision is high. I will optimize before shipping; expected 30 to 60 percent smaller, but not yet measured.
Verdict: the character and prop source for the shopkeeper, the empty states, and the small scenes.

**Open Peeps, by Pablo Stanley.**
License: CC0.
What it gives: hand-drawn character parts, 584,688 combinations, for composing a specific person.
Verdict: second character source. Parts, not finished drawings, so assembly is hand work. Open Doodles is faster for the first pass.

**Kenney.**
License: CC0. The support page states all game assets are public domain.
What it gives: game-style props, coin shapes, bags, tags, UI packs.
Verdict: a parts bin for small objects if a prop is missing. No mandatory use.

**Lucide.**
License: ISC, with the MIT notice for the Feather-derived icons.
Already installed as `lucide-react`, so the mobile tab bar icons cost nothing new.
Verdict: use for the four tab icons.

**@formkit/auto-animate.**
License: MIT.
Measured: 8,786 bytes raw, 3,459 bytes gzip, zero dependencies.
What it does: animates list insert, remove and reorder with one line. Respects reduced motion by default.
Verdict: the only new JavaScript dependency in this push. Used for inbox arrivals and the bag list.

**Hand-written CSS keyframes.**
License: ours. Cost: a few hundred bytes.
Verdict: the base layer for every ambient loop.

### 3.2 Hold, do not rely on

**DrawKit.**
License read directly: commercial and non-commercial use, modification allowed, attribution not required, no stand-alone redistribution, no AI training, no merchandise.
Style: editorial, softer, often textured. It does not sit naturally next to 4px ink borders.
Verdict: hold as a prop source only if Open Doodles lacks something.

**unDraw.**
License read directly: free for commercial and personal use, no attribution, no pack redistribution, no AI training, no integration that makes unDraw the centre of the product.
Style: corporate flat with oversized limbs, usually blue and purple. It would fight the shop palette.
Verdict: hold. Not the look.

### 3.3 Drop, with reasons

**Storyset.** The FAQ states attribution is required every time on the free tier. That puts a credit line on a submission page for generic corporate art. No.

**OpenMoji.** CC BY-SA 4.0. Attribution plus share-alike on anything we modify. Wrong license for a submission. No.

**Hero Patterns.** CC BY 4.0, attribution required. No need to pay that price for dots and stripes.

**SVGBackgrounds free tier.** Attribution required unless paid, plus a rule against using a graphic as the primary element, plus no AI training. No.

**LottieFiles.** The Lottie Simple License is fine for commercial use and does not require attribution. The runtime is the problem: `lottie-react` is 747,908 bytes raw, 196,017 bytes gzip. That is 57 times auto-animate for decorative loops we can write in CSS. No.

**Rive.** The React runtime license is MIT, read from the repository. Measured 364,435 bytes raw, 91,916 bytes gzip. It is a real interactive engine and the right tool if we ever want one hero character with state machines. It also needs authoring in the Rive editor, which is not a flow I can drive reliably. For this push it is 92 KB for one bag we can build in CSS. Hold as a later upgrade, not now.

**framer-motion.** 232,879 bytes raw, 80,826 bytes gzip, three dependencies. We do not need layout projection. 23 times auto-animate for this job. No.

**Aggregators such as SVG Repo and Iconduck.** Licenses vary per file, often mixed within one pack. We cannot verify each file, and a submission is the wrong place to guess. No.

---

## 4. Art direction for the five stocks

The art ruling is reopened by your instruction to design the token images properly. The interim style B coins stay live until a replacement is approved.

Three directions, to be shown as pictures, not described:

**A. Character coins.** Each stock is a little person or creature from Open Doodles, composed inside the existing coin frame. The symbol stays as the word. NVDA gets the worker, MSTR gets the investor, TSLA gets the driver, and so on. Meme-forward, and it gives the shop a cast.

**B. Object coins.** Each stock is a hand-drawn object: a chip, a stack of coins, a car key, a battery. No faces. Calmer, more adult, less funny.

**C. Letters plus one shopkeeper.** Coins keep the letters. One Open Doodles shopkeeper stands behind the counter on Home and nowhere else. Cheapest and safest, least meme energy.

My advice: A, because the product is called a meme and five little guys on a shelf is the joke made visible. B is the safe fallback. C is the smallest change.

---

## 5. Per-page directions

### 5.1 Home, the shop floor

What is wrong now: one centred column, no environment, nothing moves.

What changes:

- A full-bleed room behind the 1000px reading column. A flat dot or stripe wall, a floor line, a hanging sign on the left, a window with the stock ticker on the right.
- The content becomes two zones instead of one stack: the shelf on the left, roughly 58 percent, and the two gift lists on the right, roughly 42 percent. The reading column does not get wider, so paragraphs stay readable, but the sides are no longer dead.
- The biggest holding becomes the display piece on the shelf, larger, with a hanging price tag. The rest step down in size, as they already do.
- The faucet becomes a counter object, not a sentence in a card.

What moves:

- The awning sways a few pixels, eight seconds.
- The hanging sign sways about one degree, six seconds.
- The ticker scrolls slowly, pauses on hover and on touch, and is hidden entirely under reduced motion.
- The shopkeeper blinks every six or seven seconds.
- The doorbell sticker does one small nudge every nine seconds. Not a loop, a tick.

What stays: square corners, ink borders, hard diagonal shadows, orange keys, no coin loops.

### 5.2 Send, the counter

What is wrong now: five token buttons in a row, and a form floating in the middle.

What changes:

- The token row is gone. In its place, a drawn bag sits on the counter with a live count, for example "3 in the bag" when three stocks are picked.
- Tapping the bag opens it. The five stocks fan out as items on the counter, each with what you hold and a way to add it. Pick one and it drops into the bag; the bag bulges and settles.
- The form becomes an order pad: the fields are ruled lines on a bound pad, the note is a slip tucked into the pad.
- Desktop is two columns: the pad on the left, the bag and the running total on the right.
- A hanging OPEN sign flips to CLOSED when no wallet is connected.

What moves:

- The bag handle sways, five seconds.
- The price tag on the selected item swings.
- The bag bulges on add, one shot.
- The sign flips, one shot, only when the wallet state changes.

What stays: the plain field labels, the byte counter, the literal Wrap and send key, the receipt after sending.

### 5.3 Inbox, the mail slot

What is wrong now: envelopes in a list, and an arrival looks the same as a settled gift.

What changes:

- A door with a mail slot becomes the header object. Waiting envelopes sit in the tray under it. Settled envelopes sit in a second pile.
- The mailbox flag is up when waiting gifts exist, down when the box is empty. It is a state, not decoration.
- Envelope size follows the note length, as decision 20 already says. Postmarks stay tilted; the envelopes themselves stay straight.

What moves:

- A new gift drops through the slot and lands in the tray with one small bounce, then settles. This is the arrival, and it only fires on a real arrival.
- The flag pops up at the same moment.
- The lamp above the door sways, seven seconds.
- No fake arrivals, ever. If nothing arrived, nothing moves.

What stays: your empty line, the claim room, silent claim success, the reasons under blocked keys.

### 5.4 Sent, the receipts

What is wrong now: rows that look like the inbox rows, with no sense of a record.

What changes:

- Sent gifts become paper slips on a spike or a nail, newest on top, slightly fanned like real receipts.
- Each slip carries its status as an overprinted stamp: wrapped, unboxed, refused, returned, cancelled, expired.
- Refund and Cancel become tear-off tabs on the slip. The labels stay literal.

What moves:

- The spike sways less than a degree, nine seconds.
- A fresh stamp lands once when a slip first appears.
- A tab tears on press, one shot, then the real action runs.

What stays: dates, the refund sentences, the returned line, the expired line with the Refund key under it.

### 5.5 Mobile, the app feel

What changes:

- A bottom tab bar with four items: Home, Send, Inbox, Sent. Icons plus labels. The inbox tab wears the count badge. Active tab gets an orange top edge and an ink icon. The bar is persistent, 56px tall, with safe-area padding.
- The top bar loses its links on mobile and keeps the wordmark and wallet chip.
- The bag opens as a bottom sheet, not a centred popup. The claim room also becomes a bottom sheet on mobile.
- On Send, the primary key sticks to the bottom above the tab bar once the form is valid, so it is never hunted for.
- Page changes get a 160ms fade-up of 8px, zeroed under reduced motion.
- Touch targets at least 48px, `touch-action: manipulation`, `dvh` heights, no horizontal overflow.

Why a tab bar: it is the standard mobile app pattern, it is persistent, and our four destinations fit it exactly. The reference is Nielsen Norman Group's primer: tab bars work for four or five options, keep labels visible, and should be the main chrome. Ours has four.

---

## 6. Cost

- New JavaScript: one package, @formkit/auto-animate, 3,459 bytes gzip, zero dependencies.
- Ambient motion: hand-written CSS, a few hundred bytes.
- Art: static SVG files, lazy-loaded. Measured raw sizes of 43 to 87 KB per figure, minus optimization. No JavaScript cost.
- Icons: Lucide is already installed.
- Not adding: Lottie (196 KB gzip), Rive (92 KB gzip), framer-motion (81 KB gzip).
- Total added JavaScript for this push: about 3.4 KB gzip.

This is the cheapest possible version of "alive". It is also the version that can be removed cleanly if you hate it.

---

## 7. Rules this would overwrite, and the proposed replacement for each

Each replacement has to be solid before we touch the old rule, as you asked.

### R1. Old rule: no loops, no continuous bob on the shelf coins (decision 10)

Why it blocks: any ambient life at all is a loop, and the old ruling banned loops after rejecting a continuous bob as the dizzy screen.

Proposed replacement: the ban stays on the five coins as a group. No coin loops, no coin bobs, no coin idle. Ambient loops are allowed on environment objects only, under the five rules in section 2.

Why this is solid: it keeps the exact reason the old ruling existed, which was five fidgeting coins reading as a dizzy dashboard, and moves the life to the room, which is what makes a shop feel occupied. It also gives a test: more than six movers on a screen fails.

### R2. Old rule: the locked v5 chrome is a centred 1000px column on a flat field (decisions 6 and 23)

Why it blocks: the dead margins are a direct result of this shape.

Proposed replacement: keep 1000px as the reading measure for text and forms, and add a full-bleed shop shell behind it: wall, floor, side objects, a two-zone content grid. No paragraph gets wider.

Why this is solid: your complaint is dead space, not wide text. This fixes the space without hurting readability, and the reading measure stays a proven value.

### R3. Old rule: no texture anywhere (decision 6), and no paper texture on envelopes (decision 15)

Why it blocks: a shop with no surface treatment is a blank field.

Proposed replacement: no raster texture, no paper grain, no scrapbook craft. Flat CSS patterns (dots, stripes, checks) are allowed as environment surfaces at low contrast, never behind text.

Why this is solid: the old ban was against fake paper craft, which reads as a school project. A flat pattern is a different object and keeps the brutalist flat grammar. It also costs zero assets and zero licenses.

### R4. Old rule: interim token art, style B, final direction parked (decisions 37 and 38)

Why it blocks: the coins are placeholder art and you asked for them to be designed properly.

Proposed replacement: a proper drawn set built from CC0 parts or finished CC0 drawings, inside the existing coin frame, with the symbol kept as the word. The frame and the one map file stay, so a future swap is still five files.

Why this is solid: CC0 means no attribution and no share-alike, so the submission stays clean. The frame system means no page code changes.

### R5. Old rule: the medallion motion is hover-only, and touch loses nothing (decision 10)

Why it blocks: new interactions could quietly become hover-only again.

Proposed replacement: no information may live in hover. Ambient motion is decorative and may be absent on touch. Every new interaction, including the bag, has a tap path.

Why this is solid: it preserves the original accessibility principle and extends it to the new objects.

### R6. Old rule: shadcn is parked, and no design system gets adopted (decision 41)

Why it blocks: the bag needs a popup and the mobile claim needs a sheet, and both need focus handling.

Proposed replacement: no design system is adopted, and no new dependency is added. Reuse the existing modal pattern, and use the already-installed `radix-ui` only if focus trapping is needed. Style everything with our own classes.

Why this is solid: it gets accessibility without reopening the parked decision or importing a look we did not choose.

---

## 8. Rules that do not change

- Square corners, 4px ink borders, hard diagonal shadows, orange primary keys.
- Structural variation by meaning, never random jitter. Tilts on objects only.
- The nine voice lines, verbatim.
- The footer, both lines.
- The receipt, as built.
- Facts literal. Dates visible. Refusal and refund sentences untouched.
- Claim success stays silent. The receipt fires on send only.
- No share button, no screenshot nudge, no confetti.
- Reduced motion zeroes everything.

---

## 9. What I need from you

1. R1 to R6: yes or no each. One word is enough.
2. Art direction: A, B, or C, after I show samples. I recommend A.
3. Home shape: two zones with a side rail, or a full room with both rails. I recommend two zones plus a left hanging sign and a right ticker, because both rails plus two zones gets busy.
4. The ticker: keep or cut. It is the one element that can read as cheap if it moves too fast. I recommend keep, slow, pausable.
5. The spider in the empty inbox: in or out. It is one small joke on an empty state, and it bends no fact. I recommend in.

Then I build one page at a time, home first, and show it before the next.

---

## 10. What is not proven yet

- Optimized SVG sizes. Raw files are measured, optimization is not.
- How the room looks at 1440, 1024 and 375. That needs rendered previews.
- Whether the bag feels right under a thumb. That needs a real phone or emulation.
- Ticker performance on a low-end phone. To measure after the build.
- The in-app browser tool is gone from this session. Previews will be local pages you open, or screenshots through the Playwright install already on this machine, not the in-app browser.
