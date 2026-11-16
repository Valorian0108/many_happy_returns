// Phase 4 deployment to Base Sepolia. Deploys the gate against the REAL
// registry, the escrow, and the five test tokens, and nothing else. Creating
// the policy, proving the hard gates, minting and the gift story live in
// verify-sepolia.js and seed-sepolia.js, mirroring the local split between
// deploy.js and seed-local.js.
//
// Guards, in order: refuses any network but baseSepolia; refuses without a
// deployer key in contracts/.env; refuses when the registry address holds no
// code on the reached chain; refuses when the deployer holds no ETH to pay
// for the deploy. Testnet only. The script reads the key from nowhere else
// and never prints one.
//
// Usage:
//   put PRIVATE_KEY=... for a funded Base Sepolia test wallet into
//   contracts/.env, typed by the wallet's owner, then:
//   npx hardhat run scripts/deploy-sepolia.js --network baseSepolia
//
// Prints the addresses and saves them to contracts/.sepolia.json, which is
// gitignored, for the later scripts. The frontend env and the Vercel
// dashboard get the same values by hand.

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// The real B20 policy registry on Base Sepolia. Never a mock here.
const REAL_REGISTRY = "0x8453000000000000000000000000000000000002";

const TOKENS = [
  { key: "NVDA", name: "Test Nvidia", symbol: "NVDAc" },
  { key: "MSTR", name: "Test Strategy", symbol: "MSTRc" },
  { key: "AAPL", name: "Test Apple", symbol: "AAPLc" },
  { key: "TSLA", name: "Test Tesla", symbol: "TSLAc" },
  { key: "CRWV", name: "Test CoreWeave", symbol: "CRWVc" },
];

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "baseSepolia") {
    throw new Error(
      `deploy-sepolia.js only deploys to Base Sepolia, got "${network}".`
    );
  }

  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    throw new Error(
      "No deployer key. The wallet's owner puts PRIVATE_KEY=... for a funded Base Sepolia test wallet into contracts/.env. This script never sees the key anywhere else."
    );
  }
  const deployer = signers[0];

  const registryCode = await ethers.provider.getCode(REAL_REGISTRY);
  if (registryCode === "0x") {
    throw new Error(
      `The real registry at ${REAL_REGISTRY} has no code on the chain this RPC reaches. Wrong network or wrong RPC; nothing was deployed.`
    );
  }

  const balance = await ethers.provider.getBalance(deployer.address);
  if (balance === 0n) {
    throw new Error(
      `Deployer ${deployer.address} holds no ETH on Base Sepolia. Fund it from a faucet first, then re-run. Nothing was deployed.`
    );
  }

  console.log("Deploying to Base Sepolia.");
  console.log("Registry (real):        ", REAL_REGISTRY);
  console.log("Deployer (gate admin):  ", deployer.address);
  console.log("Deployer balance (wei): ", balance.toString());

  const gate = await (
    await ethers.getContractFactory("EligibilityGate")
  ).deploy(REAL_REGISTRY);
  await gate.waitForDeployment();
  console.log("EligibilityGate         ", await gate.getAddress());

  const escrow = await (
    await ethers.getContractFactory("GiftEscrow")
  ).deploy(await gate.getAddress());
  await escrow.waitForDeployment();
  console.log("GiftEscrow              ", await escrow.getAddress());

  const addresses = {
    network: "baseSepolia",
    registry: REAL_REGISTRY,
    EligibilityGate: await gate.getAddress(),
    GiftEscrow: await escrow.getAddress(),
  };

  for (const t of TOKENS) {
    const token = await (
      await ethers.getContractFactory("TestStockToken")
    ).deploy(t.name, t.symbol, REAL_REGISTRY);
    await token.waitForDeployment();
    addresses[`TOKEN_${t.key}`] = await token.getAddress();
    console.log(t.symbol.padEnd(24), addresses[`TOKEN_${t.key}`]);
  }

  const outPath = path.join(__dirname, "..", ".sepolia.json");
  fs.writeFileSync(outPath, JSON.stringify(addresses, null, 2) + "\n");
  console.log("");
  console.log("Saved addresses to contracts/.sepolia.json, which is gitignored.");
  console.log("Next: verify-sepolia.js proves the four hard gates on the real");
  console.log("registry before any token is pointed at a policy.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
