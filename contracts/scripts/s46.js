// Step 4.6 helper: drives the shop and stranger side of the flow test while
// the user drives FRIEND through the real UI. Every action here uses the keys
// already in contracts/.env and prints what it proved, including tx hashes for
// Basescan. Nothing here mints or burns; it only moves what the seed left.
//
// Usage (from contracts/):
//   node scripts/s46.js balances [shop|friend|stranger]
//   node scripts/s46.js gift <id>
//   node scripts/s46.js canclaim <id>
//   node scripts/s46.js policy <NVDA|MSTR|AAPL|TSLA|CRWV>
//   node scripts/s46.js approve <who> <NVDA|MSTR|AAPL|TSLA|CRWV> <amount>
//   node scripts/s46.js create <sender> <recipient> <SYM> <amount> <unlockInSec> <expiryInSec> <message>
//   node scripts/s46.js topup <friend|stranger> <NVDA|MSTR|AAPL|TSLA|CRWV> <amount>
//   node scripts/s46.js claim <id> <shop|friend|stranger>
//   node scripts/s46.js refund <id> <who>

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
const TOKENS = {
  NVDA: STATE.TOKEN_NVDA,
  MSTR: STATE.TOKEN_MSTR,
  AAPL: STATE.TOKEN_AAPL,
  TSLA: STATE.TOKEN_TSLA,
  CRWV: STATE.TOKEN_CRWV,
};

const ERC20 = [
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address,uint256) returns (bool)",
  "function approve(address,uint256) returns (bool)",
  "function allowance(address,address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
];
const ESCROW = [
  "function gifts(uint256) view returns (uint256 giftId, address sender, address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message, uint8 status, uint8 refusalReason)",
  "function canClaim(uint256) view returns (bool allowed, uint8 code)",
  "function claimGift(uint256) returns (bool)",
  "function refundGift(uint256) returns ()",
  "function createGift(address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message) returns (uint256)",
  "function nextGiftId() view returns (uint256)",
];
const STATUS = ["Pending", "Claimed", "Refused", "Refunded", "Cancelled"];
const CODE = ["Allowed", "NotAvailable", "NotYetUnlocked", "Expired", "NoGift", "AdminBlocked", "SenderBlocked", "ReceiverBlocked", "ExecutorBlocked", "Paused", "Unverified"];

async function main() {
  const [cmd, a1, a2, a3, a4, a5, a6] = process.argv.slice(2);
  const provider = new ethers.JsonRpcProvider(RPC);

  const walletFor = (name) => {
    const k = WHO[name];
    if (!k) throw new Error(`unknown wallet ${name}`);
    return new ethers.Wallet(k, provider);
  };
  const short = (a) => `${a.slice(0, 6)}...${a.slice(-4)}`;
  const fmt = (raw, dec) => ethers.formatUnits(raw, dec);

  if (cmd === "balances") {
    const name = a1 || "friend";
    const w = walletFor(name);
    console.log(`${name} ${w.address}`);
    const eth = await provider.getBalance(w.address);
    console.log(`  ETH  ${ethers.formatEther(eth)}`);
    for (const [sym, addr] of Object.entries(TOKENS)) {
      const t = new ethers.Contract(addr, ERC20, provider);
      const [bal, dec] = await Promise.all([t.balanceOf(w.address), t.decimals()]);
      console.log(`  ${sym}  ${fmt(bal, dec)}  (raw ${bal})`);
    }
    return;
  }

  if (cmd === "gift") {
    const e = new ethers.Contract(STATE.GiftEscrow, ESCROW, provider);
    const g = await e.gifts(BigInt(a1));
    const t = new ethers.Contract(g.stockToken, ERC20, provider);
    const dec = await t.decimals();
    const sym = await t.symbol();
    const d = (u) => (u === 0n ? "-" : new Date(Number(u) * 1000).toISOString().slice(0, 16).replace("T", " ") + " UTC");
    console.log(`gift ${g.giftId}: ${sym} ${fmt(g.amount, dec)}  ${short(g.sender)} -> ${short(g.recipient)}`);
    console.log(`  status ${STATUS[g.status]}  refusalReason ${g.refusalReason} (${CODE[g.refusalReason] || "?"})`);
    console.log(`  unlock ${d(g.unlockDate)}  expiry ${d(g.expiryDate)}`);
    console.log(`  message "${g.message}"`);
    return;
  }

  if (cmd === "canclaim") {
    const e = new ethers.Contract(STATE.GiftEscrow, ESCROW, provider);
    const [allowed, code] = await e.canClaim(BigInt(a1));
    console.log(`gift ${a1}: allowed=${allowed} code=${code} (${CODE[code]})`);
    return;
  }

  if (cmd === "policy") {
    const REG = "0x8453000000000000000000000000000000000002";
    const REG_ABI = [
      "function isAuthorized(uint64,address) view returns (bool)",
      "function policyExists(uint64) view returns (bool)",
      "function policyAdmin(uint64) view returns (address)",
    ];
    const SENDER = "0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5";
    const RECEIVER = "0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363";
    const EXECUTOR = "0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8";
    const TOK_ABI = ["function policyId(bytes32) view returns (uint64)"];
    const sym = (a1 || "CRWV").toUpperCase();
    const tok = new ethers.Contract(TOKENS[sym], TOK_ABI, provider);
    const reg = new ethers.Contract(REG, REG_ABI, provider);
    const ids = {
      sender: await tok.policyId(SENDER),
      receiver: await tok.policyId(RECEIVER),
      executor: await tok.policyId(EXECUTOR),
    };
    console.log(`${sym}c policy ids on Base Sepolia: sender ${ids.sender}, receiver ${ids.receiver}, executor ${ids.executor}`);
    for (const [scope, id] of Object.entries(ids)) {
      const exists = await reg.policyExists(id);
      const admin = exists ? await reg.policyAdmin(id) : "-";
      console.log(`  scope ${scope}, policy ${id}: exists ${exists}, admin ${admin === "-" ? "-" : short(admin)}`);
      for (const who of ["shop", "friend", "stranger"]) {
        const ok = await reg.isAuthorized(id, walletFor(who).address);
        console.log(`    ${who.padEnd(8)} authorized: ${ok}`);
      }
    }
    return;
  }

  if (cmd === "approve") {
    const [who, sym, amount] = [a1, a2, a3];
    const w = walletFor(who);
    const t = new ethers.Contract(TOKENS[sym], ERC20, w);
    const dec = await t.decimals();
    const raw = ethers.parseUnits(amount, dec);
    const tx = await t.approve(STATE.GiftEscrow, raw);
    const r = await tx.wait();
    console.log(`approve ${sym} ${amount} from ${who} to escrow: mined status ${r.status} tx ${r.hash}`);
    return;
  }

  if (cmd === "topup") {
    const [who, sym, amount] = [a1, a2, a3];
    const shop = walletFor("shop");
    const to = walletFor(who).address;
    const t = new ethers.Contract(TOKENS[sym], ERC20, shop);
    const dec = await t.decimals();
    const raw = ethers.parseUnits(amount, dec);
    const tx = await t.transfer(to, raw);
    const r = await tx.wait();
    console.log(`topup ${sym} ${amount} shop -> ${who}: mined status ${r.status} tx ${r.hash}`);
    return;
  }

  if (cmd === "claim") {
    const [id, who] = [BigInt(a1), a2];
    const w = walletFor(who);
    const e = new ethers.Contract(STATE.GiftEscrow, ESCROW, w);
    const tx = await e.claimGift(id);
    const r = await tx.wait();
    const g = await e.gifts(id);
    console.log(`claim gift ${id} as ${who}: mined status ${r.status} tx ${r.hash}`);
    console.log(`  now status ${STATUS[g.status]} refusalReason ${g.refusalReason} (${CODE[g.refusalReason] || "-"})`);
    return;
  }

  if (cmd === "create") {
    const senderName = a1;
    const recName = a2;
    const sym = a3;
    const unlockIn = Number(a5 || 0);
    const expiryIn = Number(a6 || 0);
    const msg = process.argv.slice(8).join(" ") || "step 4.6 expiry test";
    const w = walletFor(senderName);
    const rec = walletFor(recName).address;
    const t = new ethers.Contract(TOKENS[sym], ERC20, provider);
    const dec = await t.decimals();
    const e = new ethers.Contract(STATE.GiftEscrow, ESCROW, w);
    const now = Math.floor(Date.now() / 1000);
    const tx = await e.createGift(rec, TOKENS[sym], ethers.parseUnits(a4, dec), now + unlockIn, now + expiryIn, msg);
    const r = await tx.wait();
    const gid = Number(await e.nextGiftId()) - 1;
    console.log(`create gift ${gid}: ${sym} ${a4} ${senderName} -> ${recName}, unlock +${a5}s, expiry +${a6}s`);
    console.log(`  mined status ${r.status} tx ${r.hash}`);
    return;
  }

  if (cmd === "refund") {
    const [id, who] = [BigInt(a1), a2];
    const w = walletFor(who);
    const e = new ethers.Contract(STATE.GiftEscrow, ESCROW, w);
    const tx = await e.refundGift(id);
    const r = await tx.wait();
    const g = await e.gifts(id);
    console.log(`refund gift ${id} as ${who}: mined status ${r.status} tx ${r.hash}`);
    console.log(`  now status ${STATUS[g.status]} refusalReason ${g.refusalReason} (${CODE[g.refusalReason] || "-"})`);
    return;
  }

  console.error("usage: balances|gift|canclaim|policy|approve|create|topup|claim|refund ...");
  process.exit(1);
}

main().catch((e) => {
  console.error("FAILED:", e.shortMessage || e.message);
  process.exit(1);
});
