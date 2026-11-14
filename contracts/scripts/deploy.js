// Local deployment for Phase 2. Deploys the mock registry, the gate, the
// escrow and one test token on a local chain, and logs every address.
//
// The mock registry is LOCAL ONLY. On Base Sepolia (Phase 4) the real registry
// at 0x8453000000000000000000000000000000000002 is used instead, and a
// separate deploy script with the four hard gates handles that.
//
// Usage:
//   npx hardhat run scripts/deploy.js                (in-process hardhat net)
//   npx hardhat run scripts/deploy.js --network localhost  (against hardhat node)
//
// Also importable: deployLocal() returns the deployed contracts and signers,
// used by test-flow.js and test-expiry-cancel.js so all three scripts deploy
// the exact same stack.

const { ethers } = require("hardhat");

async function deployLocal() {
  const [deployer, sender, recipient, other] = await ethers.getSigners();

  const registry = await (
    await ethers.getContractFactory("MockPolicyRegistry")
  ).deploy();

  const gate = await (
    await ethers.getContractFactory("EligibilityGate")
  ).deploy(await registry.getAddress());

  const escrow = await (
    await ethers.getContractFactory("GiftEscrow")
  ).deploy(await gate.getAddress());

  // One test token standing in for a stock. Policy ids default to 0, the
  // allow-all sentinel, which the mock answers true for, matching the real
  // registry's behaviour for an empty policy.
  const token = await (
    await ethers.getContractFactory("TestStockToken")
  ).deploy("Test Nvidia", "NVDAc", await registry.getAddress());

  return {
    deployer, // gate admin and token minter
    sender,
    recipient,
    other,
    registry,
    gate,
    escrow,
    token,
    addresses: {
      MockPolicyRegistry: await registry.getAddress(),
      EligibilityGate: await gate.getAddress(),
      GiftEscrow: await escrow.getAddress(),
      TestStockToken: await token.getAddress(),
    },
  };
}

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "hardhat" && network !== "localhost") {
    throw new Error(
      `deploy.js is for local chains only, got "${network}". ` +
        "Sepolia deployment is Phase 4 and uses the real registry with hard gates."
    );
  }

  const ctx = await deployLocal();

  console.log("Local deployment complete.");
  console.log("Network:               ", network);
  console.log("Deployer (gate admin): ", ctx.deployer.address);
  for (const [name, addr] of Object.entries(ctx.addresses)) {
    console.log(name.padEnd(22), addr);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}

module.exports = { deployLocal };
