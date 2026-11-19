// One-off staging, 19 Nov: the chain's old test notes are immutable, so the
// fix is freshness, not deletion. Four new gifts with clean notes land on top
// of every list a judge scans first: two from the shop to FRIEND, two back.
// Each is claimed straight away so the settled piles and both sent pages lead
// with notes worth reading on camera. Testnet only, keys stay in the
// gitignored contracts/.env.
//
// Usage (from contracts/): node scripts/seed-notes.js
require("dotenv").config();
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const STATE = JSON.parse(fs.readFileSync(path.join(__dirname, "..", ".sepolia.json"), "utf8"));
const RPC = process.env.SEPOLIA_RPC_URL || "https://sepolia.base.org";

const WHO = {
  shop: process.env.SHOP_PRIVATE_KEY,
  friend: process.env.FRIEND_PRIVATE_KEY,
};
const TOKENS = {
  NVDA: STATE.TOKEN_NVDA,
  MSTR: STATE.TOKEN_MSTR,
  AAPL: STATE.TOKEN_AAPL,
  CRWV: STATE.TOKEN_CRWV,
};
const ERC20 = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function approve(address,uint256) returns (bool)",
  "function allowance(address,address) view returns (uint256)",
];
const ESCROW = [
  "function createGift(address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message) returns (uint256)",
  "function claimGift(uint256) returns (bool)",
  "function canClaim(uint256) view returns (bool allowed, uint8 code)",
  "function nextGiftId() view returns (uint256)",
];

const PLAN = [
  { from: "shop", to: "friend", sym: "AAPL", amount: "1", note: "for the road trip" },
  { from: "shop", to: "friend", sym: "CRWV", amount: "2", note: "don't open these before friday" },
  { from: "friend", to: "shop", sym: "MSTR", amount: "1", note: "thanks for the coins" },
  { from: "friend", to: "shop", sym: "NVDA", amount: "1", note: "you owe me a sandwich" },
];

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const wallets = {};
  for (const [name, key] of Object.entries(WHO)) {
    wallets[name] = new ethers.Wallet(key, provider);
  }

  // gas check first: FRIEND signs two creates and two claims
  for (const name of ["shop", "friend"]) {
    const eth = await provider.getBalance(wallets[name].address);
    console.log(`${name} eth ${ethers.formatEther(eth)}`);
    if (eth < ethers.parseEther("0.002")) {
      const tx = await wallets.shop.sendTransaction({
        to: wallets[name].address,
        value: ethers.parseEther("0.002"),
      });
      await tx.wait();
      console.log(`  topped up gas: ${tx.hash}`);
    }
  }

  const escrow = new ethers.Contract(STATE.GiftEscrow, ESCROW, provider);

  for (const step of PLAN) {
    const sender = wallets[step.from];
    const token = TOKENS[step.sym];
    const t = new ethers.Contract(token, ERC20, provider);
    const dec = await t.decimals();
    const raw = ethers.parseUnits(step.amount, dec);

    const have = await t.allowance(sender.address, STATE.GiftEscrow);
    if (have < raw) {
      const ap = await t.connect(sender).approve(STATE.GiftEscrow, raw);
      await ap.wait();
      console.log(`approve ${step.sym} from ${step.from}: ${ap.hash}`);
    }

    // unlock a beat ahead of the block that mines it, then wait for the
    // chain's own clock before the claim, so neither call reverts on time
    const now = Math.floor(Date.now() / 1000);
    const cx = await escrow
      .connect(sender)
      .createGift(wallets[step.to].address, token, raw, now + 8, now + 2592000, step.note);
    const rc = await cx.wait();
    const gid = Number(await escrow.nextGiftId()) - 1;
    console.log(`gift ${gid}: ${step.sym} ${step.amount} ${step.from} -> ${step.to} "${step.note}" mined ${rc.status}`);

    for (let i = 0; i < 20; i++) {
      const [ok] = await escrow.canClaim(gid);
      if (ok) break;
      await new Promise((r) => setTimeout(r, 2000));
    }

    const cl = await escrow.connect(wallets[step.to]).claimGift(gid);
    const rl = await cl.wait();
    console.log(`  claimed by ${step.to}: mined ${rl.status} tx ${cl.hash}`);
  }

  console.log("seeded");
}

main().catch((e) => {
  console.error("FAILED:", e.shortMessage || e.message);
  process.exit(1);
});
