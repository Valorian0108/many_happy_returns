// Local-only seed for the Phase 3 UI. Deploys the full five-token stack on a
// persistent local chain and creates the exact gift story the Home screen is
// designed around, then writes the addresses to frontend/.env.local so the app
// can read them.
//
// Run against a running node:
//   npx hardhat node                       (in one terminal)
//   npx hardhat run scripts/seed-local.js --network localhost   (in another)
//
// This is a development tool, not part of the product and not a demo script.
// It never touches Sepolia.

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
const { deployLocal } = require("./deploy.js");

const SHARE = 100000000n; // 1 share at 8 decimals
const DAY = 86400;

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "localhost") {
    throw new Error(
      `seed-local.js needs a persistent node: run it with --network localhost, got "${network}".`
    );
  }

  const [a0, a1, a2, a3, a4] = await ethers.getSigners();
  const ctx = await deployLocal();
  const { deployer, registry, gate, escrow } = ctx;
  const escrowAddr = await escrow.getAddress();
  const gateAddr = await gate.getAddress();

  const NVDA = ctx.token;
  const MSTR = await (
    await ethers.getContractFactory("TestStockToken")
  ).deploy("Test Strategy", "MSTRc", await registry.getAddress());
  const AAPL = await (
    await ethers.getContractFactory("TestStockToken")
  ).deploy("Test Apple", "AAPLc", await registry.getAddress());
  const TSLA = await (
    await ethers.getContractFactory("TestStockToken")
  ).deploy("Test Tesla", "TSLAc", await registry.getAddress());
  const CRWV = await (
    await ethers.getContractFactory("TestStockToken")
  ).deploy("Test CoreWeave", "CRWVc", await registry.getAddress());

  const addr = {
    NVDA: await NVDA.getAddress(),
    MSTR: await MSTR.getAddress(),
    AAPL: await AAPL.getAddress(),
    TSLA: await TSLA.getAddress(),
    CRWV: await CRWV.getAddress(),
  };

  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const far = now + 30 * DAY;
  const later = now + 3 * DAY;

  console.log("== minting balances ==");
  await NVDA.mint(a0.address, SHARE * 20n);
  await MSTR.mint(a0.address, SHARE * 20n);
  await MSTR.mint(a1.address, SHARE * 5n);
  await AAPL.mint(a0.address, SHARE * 5n);
  await AAPL.mint(a2.address, SHARE * 2n);
  await CRWV.mint(a0.address, SHARE * 40n);
  // TSLA is deliberately never minted: the shelf shows a zero-balance tile.

  const gift = async (token, sender, recipient, amount, unlock, expiry, message) => {
    await token.connect(sender).approve(escrowAddr, amount);
    await escrow
      .connect(sender)
      .createGift(recipient.address, await token.getAddress(), amount, unlock, expiry, message);
  };

  console.log("== creating the gift story ==");
  // id1: NVDAc, a0 -> a3, immediate. a3 will claim it (claimed).
  await gift(NVDA, a0, a3, SHARE * 2n, 0, far, "Congrats on the new job!");
  // id2: MSTRc, a0 -> a2, unlocks in 2 days. Stays pending and cancellable so
  // the sender sees the Cancel key; immediate-unlock gifts have no window.
  await gift(MSTR, a0, a2, SHARE * 10n, now + 2 * DAY, far, "For the road trip fund.");
  // id3: MSTRc, a1 -> a0, immediate. Incoming and claimable.
  await gift(MSTR, a1, a0, SHARE * 2n, 0, far, "Happy birthday! Enjoy the ride.");
  // id4: AAPLc, a2 -> a0, locked for 3 days. Incoming but not yet claimable.
  await gift(AAPL, a2, a0, SHARE * 1n, later, far, "For being there.");
  // id5: CRWVc, a0 -> a4, immediate. a4 gets blocked, then claims (refused).
  await gift(CRWV, a0, a4, SHARE * 5n, 0, far, "A little something.");

  console.log("== claim and refusal ==");
  await escrow.connect(a3).claimGift(1n); // claimed
  await gate.connect(deployer).blockAddress(a4.address);
  await escrow.connect(a4).claimGift(5n); // refused, tokens stay in escrow

  const env = [
    `NEXT_PUBLIC_GIFT_ESCROW_ADDRESS=${escrowAddr}`,
    `NEXT_PUBLIC_ELIGIBILITY_GATE_ADDRESS=${gateAddr}`,
    `NEXT_PUBLIC_TOKEN_NVDA=${addr.NVDA}`,
    `NEXT_PUBLIC_TOKEN_MSTR=${addr.MSTR}`,
    `NEXT_PUBLIC_TOKEN_AAPL=${addr.AAPL}`,
    `NEXT_PUBLIC_TOKEN_TSLA=${addr.TSLA}`,
    `NEXT_PUBLIC_TOKEN_CRWV=${addr.CRWV}`,
    "",
  ].join("\n");

  const envPath = path.join(__dirname, "..", "..", "frontend", ".env.local");
  fs.writeFileSync(envPath, env);

  console.log("\nWrote", envPath);
  console.log(env);
  console.log("Preview account (a0):", a0.address);
  console.log(
    "Its well-known local key:",
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
  );
  console.log("Open http://localhost:3000/?as=" + a0.address);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
