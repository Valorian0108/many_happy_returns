// Swaps frontend/.env.local between the two committed address sets in
// frontend/env/. Local development stays canonical for UI work; Sepolia is
// the deployed demo. Neither file ever holds a private key: only public
// contract addresses and NEXT_PUBLIC values.
//
// Usage (from frontend/):
//   npm run env:local
//   npm run env:sepolia
// Restart the dev server afterwards; Next.js reads env files at startup.

const fs = require("fs");
const path = require("path");

const name = process.argv[2];
if (name !== "local" && name !== "sepolia") {
  console.error("Usage: node scripts/use-env.js <local|sepolia>");
  process.exit(1);
}

const root = path.join(__dirname, "..");
const src = path.join(root, "env", `${name}.env`);
const dest = path.join(root, ".env.local");
if (!fs.existsSync(src)) {
  console.error(`Missing ${src}. The env/ folder holds the committed address sets.`);
  process.exit(1);
}

let text = fs.readFileSync(src, "utf8");

// The WalletConnect project id is created and pasted by the user. If the
// source set does not carry one yet, keep whatever .env.local already has,
// so a swap never loses it.
const WC = "NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=";
const wcRe = new RegExp(`^${WC}(.*)$`, "m");
if (fs.existsSync(dest)) {
  const current = fs.readFileSync(dest, "utf8");
  const srcMatch = text.match(wcRe);
  const destMatch = current.match(wcRe);
  if (srcMatch && !srcMatch[1] && destMatch && destMatch[1]) {
    text = text.replace(wcRe, WC + destMatch[1]);
    console.log("Kept the WalletConnect project id from the current .env.local.");
  }
}

fs.writeFileSync(dest, text);
const label = name === "sepolia" ? "Base Sepolia (canonical set 3)" : "local Hardhat node";
console.log(`.env.local now points at the ${label} contracts.`);
console.log("Restart the dev server for Next.js to pick it up.");
