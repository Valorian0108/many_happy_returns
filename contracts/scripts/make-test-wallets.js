// Generates the three throwaway test wallets for Base Sepolia: SHOP, FRIEND
// and STRANGER. Run it once; it writes their private keys into contracts/.env
// (gitignored) and prints only the addresses. The keys are never printed.
//
// Why fresh random keys: the well-known keys that dev tools ship with get
// swept by bots within seconds of being funded on a public testnet, so a demo
// wallet must be a stranger to everyone.
//
// Idempotent: a role that already has a key in .env keeps it, so re-running
// never changes an address you already funded. To start over, delete the
// three lines from .env and re-run.
//
// Usage (from contracts/):  node scripts/make-test-wallets.js

const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const ENV_PATH = path.join(__dirname, "..", ".env");

const ROLES = [
  {
    key: "SHOP_PRIVATE_KEY",
    name: "shop",
    job: "deploys everything, creates the policy, owns the gate and the five tokens, mints, sends the demo gifts",
  },
  {
    key: "FRIEND_PRIVATE_KEY",
    name: "friend",
    job: "receives gifts and opens them",
  },
  {
    key: "STRANGER_PRIVATE_KEY",
    name: "stranger",
    job: "is blocked by the policy; tries to open a gift and is refused, which proves the refusal path",
  },
];

const KEY_RE = /^0x[0-9a-fA-F]{64}$/;

function readEnvLines() {
  if (!fs.existsSync(ENV_PATH)) return [];
  return fs.readFileSync(ENV_PATH, "utf8").split(/\r?\n/);
}

function envValue(lines, key) {
  const prefix = `${key}=`;
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith(prefix) && !t.startsWith("#")) {
      return t.slice(prefix.length).trim();
    }
  }
  return null;
}

function upsertLine(lines, key, value) {
  const prefix = `${key}=`;
  const idx = lines.findIndex((l) => l.trim().startsWith(prefix));
  if (idx >= 0) lines[idx] = `${prefix}${value}`;
  else lines.push(`${prefix}${value}`);
}

function main() {
  let lines = readEnvLines();
  const results = [];

  for (const role of ROLES) {
    const existing = envValue(lines, role.key);
    let wallet;
    let kept = false;
    if (existing && KEY_RE.test(existing)) {
      wallet = new ethers.Wallet(existing);
      kept = true;
    } else {
      wallet = ethers.Wallet.createRandom();
      upsertLine(lines, role.key, wallet.privateKey);
    }
    results.push({ role, address: wallet.address, kept });
  }

  // Drop a possible trailing empty line, then write with exactly one newline
  // at the end.
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  fs.writeFileSync(ENV_PATH, lines.join("\n") + "\n");

  console.log("Test wallets for Base Sepolia, ready in contracts/.env (gitignored):\n");
  for (const { role, address, kept } of results) {
    const tag = kept ? "kept the existing key" : "newly generated";
    console.log(`  ${role.name.toUpperCase().padEnd(9)} ${address}   (${tag})`);
    console.log(`            ${role.job}`);
  }

  console.log("\nYour only errand: open a Base Sepolia ETH faucet and claim once per address.");
  console.log("For example https://www.alchemy.com/faucets/base-sepolia (any Base Sepolia faucet works).");
  console.log("One drip each is plenty; gas there costs fractions of a cent.");
  console.log("\nThe private keys were written to contracts/.env and never printed.");
  console.log("Re-running this script keeps the same wallets, so funded addresses never change.");
}

main();
