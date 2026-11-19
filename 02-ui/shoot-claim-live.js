// Live unwrap proof on Base Sepolia through the real UI. A minimal EIP-1193
// wallet is bridged into headless chromium: the browser asks, node signs with
// the FRIEND key and submits, so the claim modal runs its whole show against
// the live chain. No keys ever reach the page; the page only ever sees a
// promise.
//
// Modes:
//   node shoot-claim-live.js            normal claim, shoot pending/opening/reveal
//   SLOW=1 node shoot-claim-live.js     hold the raw submit 15s after the hash
//                                       returns, to prove the sealed wobble
//                                       keeps wobbling through a slow confirm
//   REJECT=1 node shoot-claim-live.js   the wallet refuses the signature, to
//                                       prove the box settles back to sealed
//                                       with "Not opened yet. Try again"
//
// If FRIEND has no claimable gift waiting, SHOP sends one first (message
// "happy birthday."), which doubles as the pre-sent backup for recording.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { keccak256 } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "02-ui", "shots");
const CHAIN_ID = 84532;
const RPCS = ["https://sepolia.base.org", "https://base-sepolia-rpc.publicnode.com"];
const HOLD = process.env.SLOW ? 15000 : 0;
const REJECT = Boolean(process.env.REJECT);

function readEnv(file) {
  const env = {};
  // split on CRLF too: .env.local is LF but tools that append a line on
  // Windows can leave a lone \r, which silently kills the regex match
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([^=#]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}
const chainEnv = readEnv(path.join(ROOT, "frontend", ".env.local"));
const keyEnv = readEnv(path.join(ROOT, "contracts", ".env"));
const FRIEND = "0xA0fc3a45b436B3a370c1cA75D91D95C4895B7329";
const friend = privateKeyToAccount(keyEnv.FRIEND_PRIVATE_KEY);
const shop = privateKeyToAccount(keyEnv.SHOP_PRIVATE_KEY);
if (friend.address.toLowerCase() !== FRIEND.toLowerCase()) {
  throw new Error("FRIEND key does not match the FRIEND address");
}

const ESCROW = chainEnv.NEXT_PUBLIC_GIFT_ESCROW_ADDRESS;
const NVDA = chainEnv.NEXT_PUBLIC_TOKEN_NVDA;
const MULT_ABI = [
  {
    type: "function",
    name: "uiMultiplier",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
];

let rpcIdx = 0;
async function rpcOnce(url, method, params) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json.result;
}
async function rpc(method, params = []) {
  // public testnet RPCs flake; a JSON-RPC error counts as flake too, so walk
  // the list and then wait and walk it again before giving up
  for (let attempt = 0; attempt < 3; attempt++) {
    for (let i = 0; i < RPCS.length; i++) {
      const url = RPCS[(rpcIdx + i) % RPCS.length];
      try {
        const result = await rpcOnce(url, method, params);
        rpcIdx = (rpcIdx + i) % RPCS.length;
        return result;
      } catch (e) {
        console.log("rpc flake:", url, method, e.message);
      }
    }
    await new Promise((res) => setTimeout(res, 800));
  }
  throw new Error(method + " failed on every RPC after retries");
}

const ESCROW_ABI = [
  {
    type: "function",
    name: "createGift",
    stateMutability: "nonpayable",
    inputs: [
      { name: "recipient", type: "address" },
      { name: "stockToken", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "unlockDate", type: "uint256" },
      { name: "expiryDate", type: "uint256" },
      { name: "message", type: "string" },
    ],
    outputs: [{ name: "giftId", type: "uint256" }],
  },
  {
    type: "function",
    name: "getGiftsByRecipient",
    stateMutability: "view",
    inputs: [{ name: "recipient", type: "address" }],
    outputs: [{ name: "", type: "uint256[]" }],
  },
  {
    type: "function",
    name: "getGift",
    stateMutability: "view",
    inputs: [{ name: "giftId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "giftId", type: "uint256" },
          { name: "sender", type: "address" },
          { name: "recipient", type: "address" },
          { name: "stockToken", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "unlockDate", type: "uint256" },
          { name: "expiryDate", type: "uint256" },
          { name: "message", type: "string" },
          { name: "status", type: "uint8" },
          { name: "refusalReason", type: "uint8" },
        ],
      },
    ],
  },
];
const APPROVE_ABI = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
];

function encodeCall(fnName, args) {
  // tiny encoder: selector + abi.encode for the shapes we use here
  const { encodeFunctionData } = require("viem");
  const abi =
    fnName === "approve"
      ? APPROVE_ABI
      : fnName === "uiMultiplier"
        ? MULT_ABI
        : ESCROW_ABI;
  return encodeFunctionData({ abi, functionName: fnName, args });
}

async function shopWrite(fnName, args, to) {
  const nonce = BigInt(await rpc("eth_getTransactionCount", [shop.address, "pending"]));
  const block = await rpc("eth_getBlockByNumber", ["latest", false]);
  const baseFee = BigInt(block.baseFeePerGas || "1000000000");
  const tx = {
    to,
    data: encodeCall(fnName, args),
    value: 0n,
    nonce,
    chainId: CHAIN_ID,
    maxFeePerGas: baseFee * 2n + 1000000000n,
    maxPriorityFeePerGas: 1000000000n,
    gas: 400000n,
  };
  const signed = await shop.signTransaction(tx);
  const hash = await rpc("eth_sendRawTransaction", [signed]);
  // wait for the receipt
  for (let i = 0; i < 40; i++) {
    const r = await rpc("eth_getTransactionReceipt", [hash]);
    if (r) {
      if (r.status !== "0x1") throw new Error(fnName + " reverted");
      return r;
    }
    await new Promise((res) => setTimeout(res, 2000));
  }
  throw new Error(fnName + " receipt timeout");
}

async function ensureClaimableGift() {
  const ids = await rpc("eth_call", [
    {
      to: ESCROW,
      data: encodeCall("getGiftsByRecipient", [FRIEND]),
    },
    "latest",
  ]);
  const { decodeFunctionResult } = require("viem");
  const list = decodeFunctionResult({
    abi: ESCROW_ABI,
    functionName: "getGiftsByRecipient",
    data: ids,
  });
  const now = Math.floor(Date.now() / 1000);
  for (const id of list) {
    const raw = await rpc("eth_call", [
      { to: ESCROW, data: encodeCall("getGift", [id]) },
      "latest",
    ]);
    const g = decodeFunctionResult({ abi: ESCROW_ABI, functionName: "getGift", data: raw });
    if (
      Number(g.status) === 0 &&
      Number(g.unlockDate) <= now + 5 &&
      Number(g.expiryDate) > now
    ) {
      console.log("claimable gift waiting:", g.giftId.toString());
      return g;
    }
  }
  console.log("no claimable gift; SHOP sends the backup now");
  // Raw units from a clean 2 shares at the live multiplier, the same maths the
  // send page uses, so the reveal reads "x 2" and not "x 2.001".
  const multRaw = await rpc("eth_call", [{ to: NVDA, data: encodeCall("uiMultiplier", []) }, "latest"]);
  const mult = decodeFunctionResult({ abi: MULT_ABI, functionName: "uiMultiplier", data: multRaw });
  const raw = (2n * 10n ** 8n * 10n ** 18n) / mult;
  console.log("live multiplier", mult.toString(), "raw for 2 shares", raw.toString());
  await shopWrite("approve", [ESCROW, raw], NVDA);
  await shopWrite(
    "createGift",
    [FRIEND, NVDA, raw, 0n, BigInt(now + 30 * 86400), "happy birthday."],
    ESCROW
  );
  console.log("backup gift sent to FRIEND");
}

// The bridge the page talks to. Accounts and chain id are ours; sends are
// signed here and submitted after HOLD ms so a slow confirm can be rehearsed;
// everything else is forwarded to a public RPC.
async function bridge(args) {
  const { method, params = [] } = args || {};
  if (REJECT && method === "eth_sendTransaction") {
    const err = new Error("User rejected the request.");
    err.code = 4001;
    throw err;
  }
  switch (method) {
    case "eth_requestAccounts":
    case "eth_accounts":
      return [FRIEND];
    case "eth_chainId":
      return "0x" + CHAIN_ID.toString(16);
    case "wallet_switchEthereumChain":
    case "wallet_addEthereumChain":
      return null;
    case "eth_sendTransaction": {
      const p = params[0] || {};
      const nonce = BigInt(
        await rpc("eth_getTransactionCount", [FRIEND, "pending"])
      );
      const block = await rpc("eth_getBlockByNumber", ["latest", false]);
      const baseFee = BigInt(block.baseFeePerGas || "1000000000");
      let gas;
      try {
        gas = BigInt(
          await rpc("eth_estimateGas", [
            { from: FRIEND, to: p.to, data: p.data || "0x", value: p.value || "0x0" },
          ])
        );
      } catch {
        gas = 300000n;
      }
      const tx = {
        to: p.to,
        data: p.data || "0x",
        value: BigInt(p.value || "0x0"),
        nonce,
        chainId: CHAIN_ID,
        maxFeePerGas: baseFee * 2n + 1000000000n,
        maxPriorityFeePerGas: 1000000000n,
        gas,
      };
      const signed = await friend.signTransaction(tx);
      const hash = keccak256(signed);
      setTimeout(() => {
        rpc("eth_sendRawTransaction", [signed]).catch((e) =>
          console.log("late submit failed:", e.message)
        );
      }, HOLD);
      console.log("claim signed, hash", hash, HOLD ? `(submit in ${HOLD}ms)` : "");
      return hash;
    }
    default:
      return rpc(method, params);
  }
}

const INIT = `
(() => {
  const listeners = {};
  const provider = {
    isShopKey: true,
    request: (args) => window.ethBridge(args),
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    removeListener(ev, fn) { listeners[ev] = (listeners[ev] || []).filter((f) => f !== fn); },
    removeAllListeners() {},
  };
  window.ethereum = provider;
  const info = {
    uuid: "1d4f1c2a-9b8e-4c6d-8a2f-3e5b7c9d0f11",
    name: "Shop Key",
    icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='%23e4572e'/><circle cx='16' cy='16' r='8' fill='%23f6f1e7'/></svg>",
    rdns: "shop.key",
  };
  const announce = () =>
    window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info, provider } }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
})();
`;

(async () => {
  await ensureClaimableGift();
  if (process.env.ONLY_GIFT) {
    console.log("gift ready; exiting before the browser");
    return;
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push("console: " + m.text());
      console.log("PAGE CONSOLE:", m.text());
    }
  });
  page.on("pageerror", (e) => {
    errors.push("pageerror: " + e.message);
    console.log("PAGE ERROR:", e.message);
  });
  await page.exposeFunction("ethBridge", bridge);
  await page.addInitScript(INIT);

  await page.goto("http://localhost:3000/inbox", { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);

  const connect = page.getByRole("button", { name: "Connect wallet" });
  if (await connect.count()) {
    await connect.first().click();
    await page.getByRole("button", { name: /Shop Key/i }).first().click();
  }
  // one shared header now: the hanging sign and its .home-wallet tag on every
  // page, TopBar's .wallet-chip retired with the wordmark bar
  await page.waitForSelector(".home-wallet", { timeout: 20000 });
  console.log("connected as", await page.locator(".home-wallet").textContent());

  await page.waitForTimeout(3500); // let the mailbox and canClaim land
  await page.getByRole("button", { name: "Claim", exact: true }).first().click();
  await page.waitForSelector(".modal-card", { timeout: 10000 });
  await page.waitForTimeout(600);
  await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-room.png") });

  await page.getByRole("button", { name: "Open it" }).click();

  if (REJECT) {
    await page.waitForSelector(".modal-status.bad", { timeout: 10000 });
    await page.waitForTimeout(700);
    const line = await page.locator(".modal-status.bad").textContent();
    const sealed = await page.locator(".unwrap-sealed").count();
    const wobbling = await page.locator(".unwrap-pending").count();
    console.log("failed line:", JSON.stringify(line), "sealed:", sealed, "still wobbling:", wobbling);
    await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-failed.png") });
    await browser.close();
    console.log("errors:", errors.length ? errors.join(" | ") : "none");
    return;
  }

  // Walk the show with a timeline so every stage change is seen and shot at
  // the right moment, even if one stage is brief.
  const t0 = Date.now();
  const seen = { pending: false, opening: false, reveal: false, failed: false };
  let slowShot = false;
  while (Date.now() - t0 < 60000) {
    const st = await page.evaluate(() => ({
      modal: Boolean(document.querySelector(".modal-card")),
      unwrap: document.querySelector(".unwrap")?.className || null,
      status: document.querySelector(".modal-status")?.textContent || null,
    }));
    const cls = st.unwrap || "";
    if (!seen.pending && cls.includes("unwrap-pending")) {
      seen.pending = true;
      const anim = await page.evaluate(() => {
        const el = document.querySelector(".unwrap");
        const cs = getComputedStyle(el);
        return cs.animationName + " " + cs.animationIterationCount;
      });
      console.log("pending at", Date.now() - t0, "ms, wobble:", anim);
      // short settle only: the screenshot itself takes a few hundred ms, and
      // waiting longer lets a fast confirm turn the shot into the opening
      await page.waitForTimeout(250);
      await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-pending.png") });
    }
    if (HOLD && seen.pending && !slowShot && Date.now() - t0 > 9000) {
      slowShot = true;
      console.log("at", Date.now() - t0, "ms still pending:", cls.includes("unwrap-pending"));
      await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-slow.png") });
    }
    if (!seen.opening && cls.includes("unwrap-opening")) {
      seen.opening = true;
      console.log("opening at", Date.now() - t0, "ms");
      // no settle: the lid lift is 900ms and the shot is a few hundred ms
      await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-opening.png") });
    }
    if (!seen.reveal && cls.includes("unwrap-reveal")) {
      seen.reveal = true;
      console.log("reveal at", Date.now() - t0, "ms");
      await page.waitForTimeout(1400); // the postmark lands last, 620ms in
      const post = await page.evaluate(() => {
        const el = document.querySelector(".uw-post");
        return { opacity: getComputedStyle(el).opacity, text: el.textContent };
      });
      console.log("postmark:", JSON.stringify(post));
      await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-reveal.png") });
    }
    if (!seen.failed && st.status && st.status.includes("Not opened yet")) {
      seen.failed = true;
      console.log("failed line at", Date.now() - t0, "ms:", JSON.stringify(st.status));
      await page.locator(".modal-card").screenshot({ path: path.join(OUT, "unwrap-live-failed.png") });
    }
    if (!st.modal) {
      console.log("modal gone at", Date.now() - t0, "ms");
      break;
    }
    if (seen.reveal && seen.pending) break;
    await page.waitForTimeout(120);
  }
  console.log("seen:", JSON.stringify(seen));
  if (!seen.reveal) {
    await page.screenshot({ path: path.join(OUT, "unwrap-live-stuck.png") });
  }

  if (seen.reveal) {
    await page.getByRole("button", { name: "Done" }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, "unwrap-live-after.png") });
  }

  await browser.close();
  console.log("errors:", errors.length ? errors.join(" | ") : "none");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
