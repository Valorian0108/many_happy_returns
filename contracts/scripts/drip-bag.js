// One-off: a wallet claims today's demo bag on Base Sepolia so the inbox's
// tilted "Back on ..." chip state can be photographed. Testnet only, keys
// stay in the gitignored contracts/.env. Prints what it proved.
//
// Usage (from contracts/): node scripts/drip-bag.js [shop|friend|stranger]
require("dotenv").config();
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const STATE = JSON.parse(fs.readFileSync(path.join(__dirname, "..", ".sepolia.json"), "utf8"));
const RPC = process.env.SEPOLIA_RPC_URL || "https://sepolia.base.org";
const WHO = {
  shop: process.env.SHOP_PRIVATE_KEY,
  friend: process.env.FRIEND_PRIVATE_KEY,
  stranger: process.env.STRANGER_PRIVATE_KEY,
};

const FAUCET = [
  "function canDrip(address wallet, address token) view returns (bool allowed, uint256 readyAt)",
  "function dripAll()",
];

async function main() {
  const name = process.argv[2] || "shop";
  const key = WHO[name];
  if (!key) throw new Error(`unknown wallet ${name}`);
  const provider = new ethers.JsonRpcProvider(RPC);
  const w = new ethers.Wallet(key, provider);
  const eth = await provider.getBalance(w.address);
  console.log(`${name} ${w.address}  eth ${ethers.formatEther(eth)}`);

  const f = new ethers.Contract(STATE.TestFaucet, FAUCET, provider);
  const [ok, at] = await f.canDrip(w.address, STATE.TOKEN_NVDA);
  console.log(`canDrip NVDA: allowed=${ok} readyAt=${at}`);
  if (!ok) {
    console.log("already claimed today, nothing to do");
    return;
  }
  if (eth === 0n) {
    console.log("no gas, stop");
    return;
  }
  const tx = await f.connect(w).dripAll();
  const r = await tx.wait();
  console.log(`dripAll mined status ${r.status} tx ${r.hash}`);
}

main().catch((e) => {
  console.error("FAILED:", e.shortMessage || e.message);
  process.exit(1);
});
