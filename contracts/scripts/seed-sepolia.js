// Phase 4 seed for Base Sepolia. Attaches to the contracts deploy-sepolia.js
// already deployed (it does NOT redeploy), mints the display balances, and
// creates the same five-gift story the Home screen is designed around, adapted
// to the three funded wallets: shop, friend, stranger.
//
// The refusal is real: CRWVc's receiver scope points at the live registry
// BLOCKLIST policy (id recorded in .sepolia.json by verify-sepolia.js), and
// the stranger is on it.
// No app-level blocklist is used, so the refusal comes from Base's own
// precompile, not from us.
//
// Roles map from the local five-actor story onto three wallets:
//   local a0 (shop)      -> shop      sends and holds the shelf
//   local a1, a2, a3     -> friend    the counterparty both directions
//   local a4 (blocked)   -> stranger  blocked by the real policy
//
// Guards: baseSepolia only; .sepolia.json present with a policyId (verify ran);
// shop, friend and stranger keys present and funded; CRWVc receiver policy
// non-zero. Idempotent: minting is shortfall-based, gifts are created only on
// a fresh escrow (nextGiftId 1), and claims are guarded by gift status, so a
// re-run neither double-mints nor duplicates the story.
//
// Usage (from contracts/):
//   npx hardhat run scripts/seed-sepolia.js --network baseSepolia

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const STATE_PATH = path.join(__dirname, "..", ".sepolia.json");
const SHARE = 100000000n; // 1 share at 8 decimals
const DAY = 86400;

const RECEIVER_SCOPE =
  "0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363";

// GiftStatus enum ordinals.
const PENDING = 0n;
const CLAIMED = 1n;
const REFUSED = 2n;

// ClaimCode / Refusal ordinals we assert against.
const CODE_ALLOWED = 0n;
const CODE_NOT_YET_UNLOCKED = 2n;
const CODE_RECEIVER_BLOCKED = 7n;

let failures = 0;
function check(cond, label) {
  if (cond) console.log(`  ok    ${label}`);
  else {
    failures++;
    console.log(`  FAIL  ${label}`);
  }
  return Boolean(cond);
}

function addressFromKey(key) {
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) return null;
  return new ethers.Wallet(key).address;
}

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "baseSepolia") {
    throw new Error(
      `seed-sepolia.js only seeds Base Sepolia, got "${network}".`
    );
  }
  if (!fs.existsSync(STATE_PATH)) {
    throw new Error("contracts/.sepolia.json is missing. Run deploy-sepolia.js first.");
  }
  const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
  if (state.policyId == null) {
    throw new Error("No policyId in .sepolia.json. Run verify-sepolia.js first; the refusal needs the live policy.");
  }

  const shopAddr = addressFromKey(process.env.SHOP_PRIVATE_KEY || process.env.PRIVATE_KEY);
  const friendAddr = addressFromKey(process.env.FRIEND_PRIVATE_KEY);
  const strangerAddr = addressFromKey(process.env.STRANGER_PRIVATE_KEY);
  if (!shopAddr || !friendAddr || !strangerAddr) {
    throw new Error("All three role keys must be in contracts/.env. Run make-test-wallets.js.");
  }
  const signers = await ethers.getSigners();
  const signerFor = (a) => signers.find((s) => s.address.toLowerCase() === a.toLowerCase());
  const shop = signerFor(shopAddr);
  const friend = signerFor(friendAddr);
  const stranger = signerFor(strangerAddr);
  if (!shop || !friend || !stranger) {
    throw new Error("A role key did not resolve to a signer on this network. Check hardhat.config.js accounts.");
  }
  for (const [name, a] of [["shop", shopAddr], ["friend", friendAddr], ["stranger", strangerAddr]]) {
    const bal = await ethers.provider.getBalance(a);
    if (bal === 0n) throw new Error(`The ${name} wallet ${a} holds no ETH. Fund it from a faucet, then re-run.`);
  }

  // Attach to the already-deployed contracts.
  const escrow = await ethers.getContractAt("GiftEscrow", state.GiftEscrow);
  const escrowAddr = await escrow.getAddress();
  const T = {};
  for (const k of ["NVDA", "MSTR", "AAPL", "TSLA", "CRWV"]) {
    T[k] = await ethers.getContractAt("TestStockToken", state[`TOKEN_${k}`]);
    T[k].addr = state[`TOKEN_${k}`];
  }

  // The refusal depends on CRWVc's receiver scope pointing at the live policy.
  const crwvPolicy = await T.CRWV.policyId(RECEIVER_SCOPE);
  if (crwvPolicy === 0n) {
    throw new Error("CRWVc receiver policy is 0 (allow-all). Run verify-sepolia.js so the refusal is real.");
  }
  console.log(`CRWVc receiver policy is ${crwvPolicy}, the live registry BLOCKLIST. The refusal will be real.\n`);

  // ---- first seed only: mint the display balances, then create the story ----
  // Minting and gift creation are one first-run step, gated by a fresh escrow
  // (nextGiftId 1). A re-run must never mint: after the story exists, the
  // wallets legitimately hold less than their pre-gift targets, and topping
  // them back up would double-mint. On a re-run this whole block is skipped
  // and the script only re-asserts the story below.
  //
  // Within the first seed, minting is shortfall-based on purpose:
  // verify-sepolia.js leaves proof dust behind (a CRWVc top-up mint to the
  // shop, one raw CRWVc unit to the friend). No gift exists yet at this
  // point, so topping each wallet up to its exact target absorbs that dust
  // and the absolute balance assertions below hold in exact raw units.
  const nextId = await escrow.nextGiftId();
  if (nextId !== 1n) {
    console.log(`== escrow already seeded (nextGiftId ${nextId}); skipping mint and creation, will re-assert the story ==`);
  } else {
    console.log("== minting balances (shortfall to target) ==");
    const mintToTarget = async (token, holder, targetRaw) => {
      const cur = await token.balanceOf(holder);
      const sym = await token.symbol();
      if (cur >= targetRaw) {
        console.log(`  ${sym} ${holder.slice(0, 6)} already at target, nothing to mint`);
        return;
      }
      const tx = await token.connect(shop).mint(holder, targetRaw - cur);
      await tx.wait();
      console.log(`  ${sym} minted up to target for ${holder.slice(0, 6)} (${((targetRaw - cur) / SHARE).toString()} shares plus dust)`);
    };
    await mintToTarget(T.NVDA, shopAddr, SHARE * 20n);
    await mintToTarget(T.MSTR, shopAddr, SHARE * 20n);
    await mintToTarget(T.AAPL, shopAddr, SHARE * 5n);
    await mintToTarget(T.CRWV, shopAddr, SHARE * 40n);
    // TSLA deliberately never minted: the shelf shows a zero-balance tile.
    await mintToTarget(T.MSTR, friendAddr, SHARE * 5n);
    await mintToTarget(T.AAPL, friendAddr, SHARE * 2n);

    const now = (await ethers.provider.getBlock("latest")).timestamp;
    const far = now + 30 * DAY;
    const gift = async (token, sender, recipientAddr, amountRaw, unlock, expiry, message) => {
      const appr = await token.connect(sender).approve(escrowAddr, amountRaw);
      await appr.wait();
      const tx = await escrow
        .connect(sender)
        .createGift(recipientAddr, token.addr, amountRaw, unlock, expiry, message);
      const rc = await tx.wait();
      console.log(`  gift created in block ${rc.blockNumber}`);
    };

    console.log("\n== creating the gift story ==");
    // id1: NVDAc shop -> friend, immediate. friend will claim it (Claimed).
    console.log("id1 NVDAc shop->friend, immediate");
    await gift(T.NVDA, shop, friendAddr, SHARE * 2n, 0, far, "Congrats on the new job!");
    // id2: MSTRc shop -> friend, unlocks in 2 days. Pending and cancellable.
    console.log("id2 MSTRc shop->friend, unlocks +2d (cancellable)");
    await gift(T.MSTR, shop, friendAddr, SHARE * 10n, now + 2 * DAY, far, "For the road trip fund.");
    // id3: MSTRc friend -> shop, immediate. Incoming and claimable by shop.
    console.log("id3 MSTRc friend->shop, immediate (claimable)");
    await gift(T.MSTR, friend, shopAddr, SHARE * 2n, 0, far, "Happy birthday! Enjoy the ride.");
    // id4: AAPLc friend -> shop, locked 3 days. Incoming but not yet claimable.
    console.log("id4 AAPLc friend->shop, unlocks +3d (locked)");
    await gift(T.AAPL, friend, shopAddr, SHARE * 1n, now + 3 * DAY, far, "For being there.");
    // id5: CRWVc shop -> stranger, immediate. stranger is blocked -> Refused.
    console.log("id5 CRWVc shop->stranger, immediate (will be refused)");
    await gift(T.CRWV, shop, strangerAddr, SHARE * 5n, 0, far, "A little something.");

    console.log("\n== settling the claim and the refusal ==");
    // friend claims id1 -> Claimed.
    const c1 = await escrow.connect(friend).claimGift(1n);
    await c1.wait();
    console.log("  friend claimed id1");

    // The gate reads the live registry BEFORE stranger claims: canClaim(5)
    // must already say ReceiverBlocked. This is the real registry saying no.
    const [preAllowed, preCode] = await escrow.canClaim(5n);
    check(preAllowed === false && preCode === CODE_RECEIVER_BLOCKED,
      `canClaim(id5) before the claim: allowed=${preAllowed}, code=${preCode} (7 = ReceiverBlocked, from the live registry)`);

    // stranger claims id5 -> Refused, recorded, tokens stay in escrow.
    const c5 = await escrow.connect(stranger).claimGift(5n);
    const rc5 = await c5.wait();
    console.log(`  stranger claimed id5 in block ${rc5.blockNumber} (expect Refused)`);
  }

  // ---- assert the whole story, in exact raw units (multiplier-agnostic) ----
  console.log("\n== asserting the story ==");
  const g1 = await escrow.getGift(1n);
  const g2 = await escrow.getGift(2n);
  const g3 = await escrow.getGift(3n);
  const g4 = await escrow.getGift(4n);
  const g5 = await escrow.getGift(5n);
  const nowTs = BigInt((await ethers.provider.getBlock("latest")).timestamp);

  check(g1.status === CLAIMED, "id1 NVDAc shop->friend is Claimed");
  check(g2.status === PENDING && g2.unlockDate > nowTs, "id2 MSTRc shop->friend is Pending and still locked (cancellable)");
  check(g3.status === PENDING && g3.unlockDate <= nowTs, "id3 MSTRc friend->shop is Pending and unlocked (claimable)");
  const [c3allowed, c3code] = await escrow.canClaim(3n);
  check(c3allowed === true && c3code === CODE_ALLOWED, "canClaim(id3) says the shop can claim it now");
  check(g4.status === PENDING && g4.unlockDate > nowTs, "id4 AAPLc friend->shop is Pending and locked");
  const [c4allowed, c4code] = await escrow.canClaim(4n);
  check(c4allowed === false && c4code === CODE_NOT_YET_UNLOCKED, "canClaim(id4) says not yet unlocked");
  check(g5.status === REFUSED && g5.refusalReason === CODE_RECEIVER_BLOCKED,
    `id5 CRWVc shop->stranger is Refused with reason ${g5.refusalReason} (7 = ReceiverBlocked)`);

  console.log("\n== asserting balances (raw units) ==");
  const bal = async (token, who) => token.balanceOf(who);
  check((await bal(T.NVDA, shopAddr)) === SHARE * 18n, "shop holds 18 NVDAc raw (minted 20, gifted 2)");
  check((await bal(T.MSTR, shopAddr)) === SHARE * 10n, "shop holds 10 MSTRc raw (minted 20, 10 locked in id2)");
  check((await bal(T.AAPL, shopAddr)) === SHARE * 5n, "shop holds 5 AAPLc raw");
  check((await bal(T.CRWV, shopAddr)) === SHARE * 35n, "shop holds 35 CRWVc raw (minted 40, 5 refused into escrow)");
  check((await bal(T.TSLA, shopAddr)) === 0n, "shop holds 0 TSLAc (the zero-balance shelf tile)");
  check((await bal(T.NVDA, friendAddr)) === SHARE * 2n, "friend holds 2 NVDAc raw (claimed id1)");
  check((await bal(T.MSTR, friendAddr)) === SHARE * 3n, "friend holds 3 MSTRc raw (minted 5, sent 2)");
  check((await bal(T.AAPL, friendAddr)) === SHARE * 1n, "friend holds 1 AAPLc raw (minted 2, sent 1)");
  check((await bal(T.CRWV, strangerAddr)) === 0n, "stranger holds 0 CRWVc raw (refused, tokens never arrived)");
  check((await bal(T.CRWV, escrowAddr)) === SHARE * 5n, "escrow holds the 5 refused CRWVc, refundable to shop");

  if (failures > 0) {
    throw new Error(`${failures} story assertion(s) failed; see the FAIL lines above.`);
  }

  // Recorded only after every assertion passed, so seededAt always means
  // "this set tells the full story, proven".
  state.seededAt = new Date().toISOString();
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n");

  // Keep the frontend's committed Sepolia address set in sync with the
  // canonical deployment, so it can never point at a dead set. Only public
  // addresses are written; keys never leave contracts/.env.
  const feEnvPath = path.join(__dirname, "..", "..", "frontend", "env", "sepolia.env");
  if (fs.existsSync(path.dirname(feEnvPath))) {
    const feEnv = [
      "# Base Sepolia address set, canonical deployment (decision log).",
      "# Activate with: npm run env:sepolia   (copies this file to .env.local)",
      "# Rewritten automatically by seed-sepolia.js after a successful seed.",
      "NEXT_PUBLIC_CHAIN=sepolia",
      "NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=",
      `NEXT_PUBLIC_GIFT_ESCROW_ADDRESS=${state.GiftEscrow}`,
      `NEXT_PUBLIC_ELIGIBILITY_GATE_ADDRESS=${state.EligibilityGate}`,
      `NEXT_PUBLIC_TOKEN_NVDA=${state.TOKEN_NVDA}`,
      `NEXT_PUBLIC_TOKEN_MSTR=${state.TOKEN_MSTR}`,
      `NEXT_PUBLIC_TOKEN_AAPL=${state.TOKEN_AAPL}`,
      `NEXT_PUBLIC_TOKEN_TSLA=${state.TOKEN_TSLA}`,
      `NEXT_PUBLIC_TOKEN_CRWV=${state.TOKEN_CRWV}`,
      "",
    ].join("\n");
    // Preserve a WalletConnect project id the user already put in the file.
    let out = feEnv;
    if (fs.existsSync(feEnvPath)) {
      const prev = fs.readFileSync(feEnvPath, "utf8");
      const m = prev.match(/^NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=(.+)$/m);
      if (m) out = out.replace("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=", `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=${m[1]}`);
    }
    fs.writeFileSync(feEnvPath, out);
    console.log("\nfrontend/env/sepolia.env synced with these addresses.");
  }

  console.log("\nSEEDED. The Base Sepolia shop now tells the full story end to end.");
  console.log("Frontend env for the Sepolia wiring step:");
  console.log(`  NEXT_PUBLIC_GIFT_ESCROW_ADDRESS=${state.GiftEscrow}`);
  console.log(`  NEXT_PUBLIC_ELIGIBILITY_GATE_ADDRESS=${state.EligibilityGate}`);
  console.log(`  NEXT_PUBLIC_TOKEN_NVDA=${state.TOKEN_NVDA}`);
  console.log(`  NEXT_PUBLIC_TOKEN_MSTR=${state.TOKEN_MSTR}`);
  console.log(`  NEXT_PUBLIC_TOKEN_AAPL=${state.TOKEN_AAPL}`);
  console.log(`  NEXT_PUBLIC_TOKEN_TSLA=${state.TOKEN_TSLA}`);
  console.log(`  NEXT_PUBLIC_TOKEN_CRWV=${state.TOKEN_CRWV}`);
  console.log(`\nBrowse the escrow: https://sepolia.basescan.org/address/${state.GiftEscrow}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
