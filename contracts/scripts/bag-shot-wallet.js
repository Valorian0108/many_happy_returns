// One-off: mint a throwaway wallet, give it gas, let it claim today's bag so
// the inbox chip state can be photographed on a truly empty inbox. Testnet
// only. The key lives in this process alone and is never stored or printed.
//
// Usage (from contracts/): node scripts/bag-shot-wallet.js
require("dotenv").config();
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const STATE = JSON.parse(fs.readFileSync(path.join(__dirname, "..", ".sepolia.json"), "utf8"));
const RPC = process.env.SEPOLIA_RPC_URL || "https://sepolia.base.org";

const FAUCET = [
  "function canDrip(address wallet, address token) view returns (bool allowed, uint256 readyAt)",
  "function dripAll()",
];

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC);
  const shop = new ethers.Wallet(process.env.SHOP_PRIVATE_KEY, provider);
  const throwaway = ethers.Wallet.createRandom().connect(provider);
  console.log("throwaway address:", throwaway.address);

  const gas = ethers.parseEther("0.002");
  const tx1 = await shop.sendTransaction({ to: throwaway.address, value: gas });
  await tx1.wait();
  console.log("gas sent:", tx1.hash);

  const f = new ethers.Contract(STATE.TestFaucet, FAUCET, throwaway);
  const tx2 = await f.dripAll();
  const r = await tx2.wait();
  console.log("dripAll mined status", r.status, "tx", tx2.hash);
}

main().catch((e) => {
  console.error("FAILED:", e.shortMessage || e.message);
  process.exit(1);
});
