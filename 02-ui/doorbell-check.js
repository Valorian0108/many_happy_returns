// Doorbell QA: prove that a gift sent while the app is open rings on the
// recipient's screen without a refresh. Opens Home as an empty-mailbox
// account (hardhat #5), seeds the first poll, then sends a real gift to that
// account from a0 on the local chain and waits for the sticker to ring.
//
// Run from the repo root:
//   NODE_PATH=frontend/node_modules;<npx playwright cache> node 02-ui/doorbell-check.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { createWalletClient, http, parseAbi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const env = {};
for (const line of fs
  .readFileSync(path.join(__dirname, "..", "frontend", ".env.local"), "utf8")
  .split("\n")) {
  const m = line.match(/^([^=]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const A0_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const RECIPIENT = "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc"; // hardhat #5
const SHARE = 100000000n; // 1 share at 8 decimals

const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
]);
const escrowAbi = parseAbi([
  "function createGift(address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message) returns (uint256 giftId)",
]);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto("http://localhost:3000/?as=" + RECIPIENT, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(4000); // first poll seeds the known ids

  const account = privateKeyToAccount(A0_KEY);
  const client = createWalletClient({
    account,
    transport: http("http://127.0.0.1:8545"),
  });
  const escrow = env.NEXT_PUBLIC_GIFT_ESCROW_ADDRESS;
  const mstr = env.NEXT_PUBLIC_TOKEN_MSTR;

  await client.writeContract({
    address: mstr,
    abi: erc20Abi,
    functionName: "approve",
    args: [escrow, SHARE * 2n],
  });
  const now = Math.floor(Date.now() / 1000);
  const hash = await client.writeContract({
    address: escrow,
    abi: escrowAbi,
    functionName: "createGift",
    args: [
      RECIPIENT,
      mstr,
      SHARE * 2n,
      0n,
      BigInt(now + 30 * 86400),
      "Surprise! Open it now.",
    ],
  });
  console.log("gift sent, tx", hash);

  await page.waitForSelector(".doorbell", { timeout: 30000 });
  console.log("doorbell rang without a refresh");
  await page.screenshot({ path: "02-ui/shots/doorbell-ring.png" });
  const stickers = await page.locator(".count-sticker").count();
  console.log("count sticker present:", stickers > 0);

  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
