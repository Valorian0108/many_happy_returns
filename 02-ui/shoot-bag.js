// Bag line proof: the resting line, the used state after a live drip, and the
// answer to a second click while the tap is closed. Uses the same bridged
// wallet as shoot-claim-live.js. If today's drip is already taken by FRIEND
// the script only shoots the used state and the second click.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { keccak256 } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "02-ui", "shots");
const CHAIN_ID = 84532;
const RPCS = ["https://sepolia.base.org", "https://base-sepolia-rpc.publicnode.com"];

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
const FAUCET = chainEnv.NEXT_PUBLIC_FAUCET_ADDRESS;
if (!/^0x[0-9a-fA-F]{40}$/.test(FAUCET || "")) {
  // fail loud here: an undefined `to` makes every canDrip call return
  // "EVM error: StackUnderflow", which looks exactly like a dead RPC
  throw new Error("NEXT_PUBLIC_FAUCET_ADDRESS missing or malformed in frontend/.env.local");
}
const TOKENS = [
  chainEnv.NEXT_PUBLIC_TOKEN_NVDA,
  chainEnv.NEXT_PUBLIC_TOKEN_MSTR,
  chainEnv.NEXT_PUBLIC_TOKEN_AAPL,
  chainEnv.NEXT_PUBLIC_TOKEN_TSLA,
  chainEnv.NEXT_PUBLIC_TOKEN_CRWV,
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

async function bridge(args) {
  const { method, params = [] } = args || {};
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
      const nonce = BigInt(await rpc("eth_getTransactionCount", [FRIEND, "pending"]));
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
      rpc("eth_sendRawTransaction", [signed]).catch((e) =>
        console.log("submit failed:", e.message)
      );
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
  const { encodeFunctionData, decodeFunctionResult } = require("viem");
  const canDripAbi = [
    {
      type: "function",
      name: "canDrip",
      stateMutability: "view",
      inputs: [
        { name: "who", type: "address" },
        { name: "token", type: "address" },
      ],
      outputs: [
        { name: "", type: "bool" },
        { name: "", type: "uint256" },
      ],
    },
  ];
  let open = null;
  const { createPublicClient, http: vhttp } = require("viem");
  const publicClient = createPublicClient({ transport: vhttp(RPCS[0]) });
  // Probe once before opening the browser: the app's own reads stall while a
  // public RPC flakes, and .wallet-chip never appears then. (The "bad windows
  // of a few minutes" this loop was built for turned out to be the env-parsing
  // bug above: FAUCET was undefined, so canDrip went to a null address and
  // every endpoint "failed" together. Real flakes are seconds, not minutes.)
  for (let probe = 0; probe < 40; probe++) {
    try {
      await publicClient.readContract({
        address: FAUCET,
        abi: canDripAbi,
        functionName: "canDrip",
        args: [FRIEND, TOKENS[0]],
      });
      break;
    } catch {
      console.log("bad RPC window, waiting 10s");
      await new Promise((res) => setTimeout(res, 10000));
    }
  }
  for (let attempt = 0; attempt < 4 && open === null; attempt++) {
    try {
      open = true;
      for (const t of TOKENS) {
        const [ok] = await publicClient.readContract({
          address: FAUCET,
          abi: canDripAbi,
          functionName: "canDrip",
          args: [FRIEND, t],
        });
        if (!ok) open = false;
      }
    } catch (e) {
      console.log("precheck attempt", attempt, "failed:", e.shortMessage || e.message);
      open = null;
      await new Promise((res) => setTimeout(res, 4000));
    }
  }
  console.log("tap open for FRIEND:", open);

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push("console: " + m.text());
      console.log("PAGE CONSOLE:", m.text());
    }
  });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("PAGE ERROR:", e.message);
  });
  await page.exposeFunction("ethBridge", bridge);
  await page.addInitScript(INIT);

  await page.goto("http://localhost:3000/", { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  // Home wears the wallet as .home-wallet (HomeHeader); .wallet-chip only
  // exists on the other pages' TopBar. The bridged wallet answers eth_accounts
  // unprompted, so wagmi's reconnect-on-mount connects by itself before any
  // click; the click path stays as a fallback for when it does not.
  const connect = page.getByRole("button", { name: /connect wallet/i });
  if (await connect.count()) {
    await connect.first().click();
    await page.getByRole("button", { name: /Shop Key/i }).first().click();
  }
  await page.waitForSelector(".home-wallet", { timeout: 20000 });
  await page.waitForTimeout(3000);

  const line = () => page.locator(".home-bag-line").textContent();
  console.log("resting line:", JSON.stringify(await line()));
  await page.locator(".home-bag").screenshot({ path: path.join(OUT, "bag-resting.png") });

  // One click. If the tap is open this signs a live drip and the line turns
  // into the used state when it confirms; if the tap is already closed the
  // line is already the used state and the click just repeats it in cherry.
  await page.locator(".home-bag-btn").click();
  await page.waitForFunction(
    () => document.querySelector(".home-bag-line")?.textContent?.includes("Come back tomorrow"),
    { timeout: 90000 }
  );
  console.log("used line:", JSON.stringify(await line()));
  await page.waitForTimeout(600);
  await page.locator(".home-bag").screenshot({ path: path.join(OUT, "bag-used.png") });

  await page.locator(".home-bag-btn").click();
  await page.waitForTimeout(700);
  console.log("second click line:", JSON.stringify(await line()));
  const twice = await page.locator(".home-bag-line.twice").count();
  console.log("second click emphasis:", twice === 1);
  await page.locator(".home-bag").screenshot({ path: path.join(OUT, "bag-twice.png") });

  await browser.close();
  console.log("errors:", errors.length ? errors.join(" | ") : "none");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
