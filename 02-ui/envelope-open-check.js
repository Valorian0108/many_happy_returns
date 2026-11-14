// Envelope opening QA: prove the flap lifts once when a gift settles while
// the inbox is open. Opens the inbox as hardhat #2 in preview, makes sure a
// pending "Open me live." gift from a0 sits in that mailbox, waits for the
// sealed envelope to appear, then settles it by sender cancel while the page
// watches. The state flip fires the one-shot opening keyframe, which we catch
// and shoot.
//
// Run from the repo root:
//   NODE_PATH=frontend/node_modules;<npx playwright cache> node 02-ui/envelope-open-check.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const {
  createWalletClient,
  createPublicClient,
  http,
  parseAbi,
} = require("viem");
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
const A2 = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const SHARE = 100000000n; // 1 share at 8 decimals
const NOTE = "Open me live.";

const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
]);
const escrowAbi = parseAbi([
  "function createGift(address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message) returns (uint256 giftId)",
  "function cancelGift(uint256 giftId)",
  "function getGift(uint256 giftId) view returns ((uint256 giftId, address sender, address recipient, address stockToken, uint256 amount, uint256 unlockDate, uint256 expiryDate, string message, uint8 status, uint8 refusalReason))",
  "function getGiftsByRecipient(address recipient) view returns (uint256[])",
]);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto("http://localhost:3000/inbox?as=" + A2, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(4000); // first poll seeds the known ids

  const escrow = env.NEXT_PUBLIC_GIFT_ESCROW_ADDRESS;
  const mstr = env.NEXT_PUBLIC_TOKEN_MSTR;
  const rpc = http("http://127.0.0.1:8545");
  const publicClient = createPublicClient({ transport: rpc });
  const a0 = createWalletClient({
    account: privateKeyToAccount(A0_KEY),
    transport: rpc,
  });

  const readGifts = async () => {
    const ids = await publicClient.readContract({
      address: escrow,
      abi: escrowAbi,
      functionName: "getGiftsByRecipient",
      args: [A2],
    });
    const gifts = [];
    for (const id of ids) {
      gifts.push(
        await publicClient.readContract({
          address: escrow,
          abi: escrowAbi,
          functionName: "getGift",
          args: [id],
        })
      );
    }
    return gifts;
  };

  // Reuse a pending "Open me live." gift if an earlier run left one that is
  // still inside its cancel window, so the mailbox does not accumulate strays.
  const nowSec = Math.floor(Date.now() / 1000);
  const cancellable = (g) =>
    Number(g.status) === 0 &&
    g.message === NOTE &&
    Number(g.unlockDate) > nowSec;
  let target = (await readGifts()).find(cancellable);
  if (!target) {
    await a0.writeContract({
      address: mstr,
      abi: erc20Abi,
      functionName: "approve",
      args: [escrow, SHARE * 2n],
    });
    await a0.writeContract({
      address: escrow,
      abi: escrowAbi,
      functionName: "createGift",
      args: [
        A2,
        mstr,
        SHARE * 2n,
        BigInt(nowSec + 2 * 86400),
        BigInt(nowSec + 30 * 86400),
        NOTE,
      ],
    });
    console.log("fresh gift sent to the viewed mailbox");
    // let the page's poll bring the sealed envelope in before we settle it
    await page.waitForTimeout(12000);
    target = (await readGifts()).find(cancellable);
  } else {
    console.log("reusing pending gift", target.giftId.toString());
    await page.waitForTimeout(2000);
  }
  if (!target) throw new Error("no pending Open me live. gift found");
  await page.screenshot({ path: "02-ui/shots/envelope-sealed-live.png" });

  await a0.writeContract({
    address: escrow,
    abi: escrowAbi,
    functionName: "cancelGift",
    args: [target.giftId],
  });
  console.log("settled by sender cancel, gift", target.giftId.toString());

  await page.waitForSelector(".envelope.is-opening", { timeout: 30000 });
  console.log("flap lift caught live");
  await page.screenshot({ path: "02-ui/shots/envelope-opening.png" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "02-ui/shots/envelope-opened.png" });

  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
