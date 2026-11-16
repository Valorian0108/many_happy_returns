// Phase 4 verification on Base Sepolia. Two parts:
//
// PART 1, reads only, always runs, needs no funded wallet:
//   - the registry precompile answers at its real address;
//   - per deployed token: points at the real registry, 8 decimals, transfer
//     pause off, uiMultiplier READ LIVE and recorded (never assumed 1e18),
//     sender and executor policy scopes at 0, the three scope constants
//     byte-identical to Base's;
//   - the registry's policy 0 sentinel authorizes everyone (the other four
//     tokens rely on it).
//
// PART 2, writes, runs only when the shop wallet exists and holds ETH:
//   - mine createPolicyWithAccounts(shop, BLOCKLIST, [stranger]) on the real
//     registry, or reuse the policy id recorded by a previous run;
//   - assert the FOUR HARD GATES before any token is pointed at the policy:
//     policyExists true, isAuthorized(id, stranger) FALSE (the only place in
//     the whole build where the registry has ever been asked to say no, and
//     the entire refusal demo rests on it), isAuthorized(id, other) true,
//     policyAdmin(id) is the shop;
//   - setPolicy on CRWVc's receiver scope, then read the id BACK and assert;
//   - set NVDAc's uiMultiplier to the real mainnet NVDAc value so the
//     frontend conversion is provable against a non-1 multiplier;
//   - prove a blocked transfer reverts PolicyForbids 0xa43fec12 and moves
//     nothing, and an unblocked transfer succeeds and moves exactly.
//
// A dry shop wallet stops after PART 1 with a plain message. Re-runs are
// idempotent: the recorded policy id is reused, setters are skipped when
// already correct.
//
// Usage (from contracts/, after deploy-sepolia.js):
//   npx hardhat run scripts/verify-sepolia.js --network baseSepolia

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
const util = require("util");

const REAL_REGISTRY = "0x8453000000000000000000000000000000000002";
const STATE_PATH = path.join(__dirname, "..", ".sepolia.json");

// Base's B20Constants scopes, byte for byte (04-tokens/b20-technical-facts.md).
const SENDER_SCOPE =
  "0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5";
const RECEIVER_SCOPE =
  "0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363";
const EXECUTOR_SCOPE =
  "0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8";

// The real B20 transfer error a blocked transfer reverts with.
const POLICY_FORBIDS = "0xa43fec12";

// The live mainnet NVDAc multiplier, measured 14 Nov 2026: 1.00053793957637e18.
const NVDA_REAL_MULTIPLIER = 0x0de29ff478c03149n;

const PROOF_AMOUNT = 1n; // raw units, 8 decimals
const TOPUP_MINT = 10n * 10n ** 8n; // 10 shares raw, only if the shop is empty

const REGISTRY_ABI = [
  "function createPolicyWithAccounts(address admin, uint8 policyType, address[] accounts) external returns (uint64)",
  "function isAuthorized(uint64 policyId, address account) external view returns (bool)",
  "function policyExists(uint64 policyId) external view returns (bool)",
  "function policyAdmin(uint64 policyId) external view returns (address)",
];

// Selectors documented from Base's reference (b20-technical-facts.md). The
// local ABI must reproduce them exactly, checked before any chain call, so a
// renamed or retyped function can never talk to the precompile by accident.
const DOCUMENTED_SELECTORS = {
  createPolicyWithAccounts: "0xa2d3044f",
  isAuthorized: "0x55a1179e",
  policyExists: "0x330f5637",
  policyAdmin: "0x09dd0a47",
};

function checkSelectors() {
  const iface = new ethers.Interface(REGISTRY_ABI);
  for (const [name, expected] of Object.entries(DOCUMENTED_SELECTORS)) {
    const got = iface.getFunction(name).selector;
    if (got !== expected) {
      throw new Error(
        `Local ABI for ${name} computes selector ${got}, documented registry selector is ${expected}. Fix the ABI before touching the chain.`
      );
    }
  }
}

// Walk an error (and its nested causes) for the revert selector. Ethers wraps
// reverted calls in several shapes across versions, so this checks every
// string it can reach, then falls back to a serialized dump.
function errorShowsSelector(err, selector) {
  const needle = selector.slice(2).toLowerCase();
  const seen = new Set();
  function walk(v, depth) {
    if (v == null || depth > 8) return false;
    if (typeof v === "string") return v.toLowerCase().includes(needle);
    if (typeof v !== "object") return false;
    if (seen.has(v)) return false;
    seen.add(v);
    if (Array.isArray(v)) return v.some((x) => walk(x, depth + 1));
    for (const k of Object.keys(v)) {
      if (k === "stack") continue;
      try {
        if (walk(v[k], depth + 1)) return true;
      } catch {
        /* hostile getters */
      }
    }
    return false;
  }
  if (walk(err, 0)) return true;
  try {
    return util
      .inspect(err, { depth: 8, maxStringLength: 200000 })
      .toLowerCase()
      .includes(needle);
  } catch {
    return false;
  }
}

function receiptStatusOf(err) {
  let e = err;
  for (let i = 0; i < 6 && e; i++) {
    if (e.receipt && e.receipt.status != null) return Number(e.receipt.status);
    e = e.error || e.cause || (e.info && e.info.error);
  }
  return null;
}

function addressFromKey(key) {
  if (!key || !/^0x[0-9a-fA-F]{64}$/.test(key)) return null;
  return new ethers.Wallet(key).address;
}

let failures = 0;
function check(cond, label) {
  if (cond) {
    console.log(`  ok    ${label}`);
  } else {
    failures++;
    console.log(`  FAIL  ${label}`);
  }
  return Boolean(cond);
}

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "baseSepolia") {
    throw new Error(
      `verify-sepolia.js only verifies on Base Sepolia, got "${network}".`
    );
  }
  checkSelectors();
  console.log("Registry ABI self-check passed: all four selectors match Base's reference.\n");

  if (!fs.existsSync(STATE_PATH)) {
    throw new Error(
      "contracts/.sepolia.json is missing. Run deploy-sepolia.js first; there is nothing deployed to verify."
    );
  }
  const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
  const tokenKeys = ["NVDA", "MSTR", "AAPL", "TSLA", "CRWV"];
  for (const k of tokenKeys) {
    if (!state[`TOKEN_${k}`]) throw new Error(`.sepolia.json has no TOKEN_${k} address. Re-run deploy-sepolia.js.`);
  }

  // ---- PART 1: reads, always run, no wallet or funds needed ----
  console.log("PART 1: reads against the real registry and the deployed tokens.\n");

  const registryCode = await ethers.provider.getCode(REAL_REGISTRY);
  check(registryCode !== "0x" && registryCode.length > 2,
    `registry ${REAL_REGISTRY} answers with code (${registryCode} is the precompile marker)`);
  const registry = new ethers.Contract(REAL_REGISTRY, REGISTRY_ABI, ethers.provider);

  const tokens = {};
  for (const k of tokenKeys) {
    tokens[k] = await ethers.getContractAt("TestStockToken", state[`TOKEN_${k}`]);
  }

  // Roles from env keys, resolved by address, never by blind signer index.
  const shopAddr = addressFromKey(process.env.SHOP_PRIVATE_KEY || process.env.PRIVATE_KEY);
  const friendAddr = addressFromKey(process.env.FRIEND_PRIVATE_KEY);
  const strangerAddr = addressFromKey(process.env.STRANGER_PRIVATE_KEY);
  const signers = await ethers.getSigners();
  const signerFor = (addr) =>
    addr ? signers.find((s) => s.address.toLowerCase() === addr.toLowerCase()) || null : null;
  const shop = signerFor(shopAddr);
  const probe = shopAddr || friendAddr || strangerAddr || REAL_REGISTRY;

  for (const k of tokenKeys) {
    const t = tokens[k];
    console.log(`${k}c  ${state[`TOKEN_${k}`]}`);
    check((await t.registry()).toLowerCase() === REAL_REGISTRY.toLowerCase(), "points at the real registry");
    check(BigInt(await t.decimals()) === 8n, "decimals is 8");
    check((await t.isPaused(0)) === false, "transfer pause is off, isPaused(0) false");
    const mult = await t.uiMultiplier();
    check(mult > 0n, `uiMultiplier read live: ${mult} (ratio ${Number(mult) / 1e18})`);
    check(await t.TRANSFER_SENDER_POLICY() === SENDER_SCOPE, "sender scope constant matches Base's");
    check(await t.TRANSFER_RECEIVER_POLICY() === RECEIVER_SCOPE, "receiver scope constant matches Base's");
    check(await t.TRANSFER_EXECUTOR_POLICY() === EXECUTOR_SCOPE, "executor scope constant matches Base's");
    check((await t.policyId(SENDER_SCOPE)) === 0n, "sender policy is 0, the allow-all sentinel");
    check((await t.policyId(EXECUTOR_SCOPE)) === 0n, "executor policy is 0, the allow-all sentinel");
    const recv = await t.policyId(RECEIVER_SCOPE);
    console.log(`  ..    receiver policy currently ${recv}${k === "CRWV" ? "" : " (expected 0)"}`);
    if (k !== "CRWV") check(recv === 0n, "receiver policy is 0 for a non-CRWV token");
  }

  check((await registry.isAuthorized(0n, probe)) === true,
    "registry: isAuthorized(0, account) true, the ALWAYS_ALLOW sentinel holds");
  check((await registry.policyExists(0n)) === true, "registry: policy 0 exists");

  if (failures > 0) {
    throw new Error(`${failures} read check(s) failed. Nothing was written. Fix the reads first.`);
  }
  console.log("\nAll reads passed.\n");

  // ---- PART 2: writes, only with a funded shop wallet ----
  const shopBalance = shopAddr ? await ethers.provider.getBalance(shopAddr) : 0n;
  if (!shop || !strangerAddr) {
    console.log("PART 2 skipped, and that is fine for now.");
    if (!shop) {
      console.log("The shop wallet key is not in contracts/.env (or has no funds path here).");
      console.log("Run scripts/make-test-wallets.js, fund the addresses, and re-run.");
    } else {
      console.log("The stranger wallet address is unknown, so there is nobody to blocklist.");
      console.log("Run scripts/make-test-wallets.js so all three roles exist, and re-run.");
    }
    return;
  }
  if (shopBalance === 0n) {
    console.log(`PART 2 skipped: the shop wallet ${shopAddr} holds no ETH on Base Sepolia.`);
    console.log("Claim a faucet drip for it, then re-run this script. The reads above");
    console.log("already passed, and the write step picks up exactly where they stopped.");
    return;
  }

  console.log("PART 2: writes. Shop wallet is funded, stranger wallet is known.\n");
  const crwv = tokens.CRWV;
  const nvda = tokens.NVDA;

  // 1. The policy: reuse a recorded id, or mine a new BLOCKLIST with the
  //    stranger already on it.
  let policyId = state.policyId != null ? BigInt(state.policyId) : null;
  if (policyId != null && !(await registry.policyExists(policyId))) {
    console.log(`Recorded policy id ${policyId} no longer exists; creating a fresh one.`);
    policyId = null;
  }
  if (policyId == null) {
    const preview = await registry
      .connect(shop)
      .createPolicyWithAccounts.staticCall(shopAddr, 0, [strangerAddr]);
    policyId = BigInt(preview);
    console.log(`Mining createPolicyWithAccounts(shop, BLOCKLIST, [stranger]); expected id ${policyId}`);
    const tx = await registry
      .connect(shop)
      .createPolicyWithAccounts(shopAddr, 0, [strangerAddr]);
    const rc = await tx.wait();
    console.log(`  mined in block ${rc.blockNumber}, tx ${rc.hash}`);
    state.policyId = policyId.toString();
    state.blocklistMember = strangerAddr;
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n");
    console.log("  policy id recorded in contracts/.sepolia.json immediately.\n");
  } else {
    console.log(`Reusing recorded policy id ${policyId}.\n`);
  }

  // 2. The four hard gates. Gate 2 is the entire refusal demo: as of 14 Nov
  //    2026 this registry had never been observed returning false for
  //    anything, and a wrong id fails open and silent.
  console.log("The four hard gates:");
  const other = friendAddr || shopAddr;
  check((await registry.policyExists(policyId)) === true, "gate 1: policyExists(id) is true");
  check((await registry.isAuthorized(policyId, strangerAddr)) === false,
    `gate 2: isAuthorized(id, stranger ${strangerAddr}) is FALSE`);
  check((await registry.isAuthorized(policyId, other)) === true,
    `gate 3: isAuthorized(id, other ${other}) is true, a one-member BLOCKLIST not a refuse-everybody policy`);
  check((await registry.policyAdmin(policyId)).toLowerCase() === shopAddr.toLowerCase(),
    "gate 4: policyAdmin(id) is the shop wallet");
  if (failures > 0) {
    throw new Error(
      `${failures} hard gate(s) failed. CRWVc was NOT pointed at this policy. A wrong id fails open and silent, so nothing proceeds until every gate passes.`
    );
  }

  // 3. Point CRWVc's receiver scope at the policy, then read the id back.
  if ((await crwv.policyId(RECEIVER_SCOPE)) !== policyId) {
    const tx = await crwv.connect(shop).setPolicy(RECEIVER_SCOPE, policyId);
    await tx.wait();
    console.log("\nCRWVc receiver policy set.");
  } else {
    console.log("\nCRWVc receiver policy already correct, setter skipped.");
  }
  check((await crwv.policyId(RECEIVER_SCOPE)) === policyId,
    "CRWVc.policyId(receiver scope) read back equals the recorded id");

  // 4. The real non-1 multiplier on NVDAc, so the frontend conversion can be
  //    proven against a real value instead of a convenient one.
  if ((await nvda.uiMultiplier()) !== NVDA_REAL_MULTIPLIER) {
    const tx = await nvda.connect(shop).setUiMultiplier(NVDA_REAL_MULTIPLIER);
    await tx.wait();
    console.log("NVDAc uiMultiplier set to the real mainnet NVDAc value.");
  } else {
    console.log("NVDAc uiMultiplier already the real mainnet value, setter skipped.");
  }
  check((await nvda.uiMultiplier()) === NVDA_REAL_MULTIPLIER,
    `NVDAc uiMultiplier read back: ${await nvda.uiMultiplier()} (1.00053793957637e18, the live mainnet value)`);

  // 5. The blocked transfer must revert PolicyForbids and move nothing.
  if ((await crwv.balanceOf(shopAddr)) < PROOF_AMOUNT) {
    const tx = await crwv.connect(shop).mint(shopAddr, TOPUP_MINT);
    await tx.wait();
    console.log(`\nMinted a small CRWVc proof balance to the shop wallet.`);
  }
  const strangerBefore = await crwv.balanceOf(strangerAddr);
  console.log("\nBlocked transfer: shop -> stranger of CRWVc, must revert PolicyForbids.");
  try {
    // Explicit gasLimit on purpose: it skips the pre-send simulation, so the
    // revert happens for real and lands on the public network as a genuine
    // failed transaction, visible on the explorer as evidence.
    const tx = await crwv
      .connect(shop)
      .transfer(strangerAddr, PROOF_AMOUNT, { gasLimit: 300000n });
    const rc = await tx.wait();
    console.log(`  FAIL  the transfer SUCCEEDED in block ${rc.blockNumber}. The policy is not enforcing.`);
    failures++;
  } catch (err) {
    const status = receiptStatusOf(err);
    let shows = errorShowsSelector(err, POLICY_FORBIDS);
    if (!shows) {
      // A mined receipt carries no revert bytes, so ask the chain directly
      // why the same call is refused: replay it as a simulation read and
      // take the error from that. State is unchanged, the stranger is still
      // blocked, so this reproduces the mined revert faithfully.
      try {
        await crwv.connect(shop).transfer.staticCall(strangerAddr, PROOF_AMOUNT);
      } catch (simErr) {
        shows = errorShowsSelector(simErr, POLICY_FORBIDS);
      }
    }
    check(shows,
      `revert carries PolicyForbids ${POLICY_FORBIDS}${status != null ? ` (mined receipt status ${status})` : ""}`);
  }
  const strangerAfter = await crwv.balanceOf(strangerAddr);
  check(strangerAfter === strangerBefore, "stranger's CRWVc balance moved not at all");

  // 6. The unblocked transfer must succeed and move exactly.
  const otherBefore = await crwv.balanceOf(other);
  console.log("\nUnblocked transfer: shop -> other of CRWVc, must succeed.");
  const tx2 = await crwv.connect(shop).transfer(other, PROOF_AMOUNT);
  const rc2 = await tx2.wait();
  check(BigInt(rc2.status) === 1n, `mined with status 1 in block ${rc2.blockNumber}`);
  check((await crwv.balanceOf(other)) === otherBefore + PROOF_AMOUNT,
    "receiver's CRWVc balance grew by exactly the proof amount");

  state.verifiedAt = new Date().toISOString();
  state.blocklistMember = strangerAddr;
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n");

  console.log(
    failures === 0
      ? "\nVERIFIED. The real registry said no for the blocked stranger and the token enforced it with the real B20 error. Next: seed-sepolia.js."
      : `\n${failures} check(s) failed; see the FAIL lines above. Nothing else was changed.`
  );
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
