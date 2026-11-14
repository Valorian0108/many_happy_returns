// Phase 2, Step 2.2: the full story on a local chain, with a balance
// assertion after every single step. This is the dress rehearsal for the
// demo: create -> claim, then create -> block -> refuse -> refund.
//
// Run: npx hardhat run scripts/test-flow.js
//
// No simulated playback. Every line below is a real transaction against the
// deployed contracts, and every balance is read back from the chain.

const { ethers } = require("hardhat");
const { deployLocal } = require("./deploy.js");

const SHARE = 100000000n; // 1 share at 8 decimals

let checks = 0;
let failures = 0;

function assert(condition, label) {
  checks++;
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    failures++;
    console.log(`  FAIL ${label}`);
  }
}

function assertEq(actual, expected, label) {
  assert(actual === expected, `${label} (expected ${expected}, got ${actual})`);
}

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "hardhat" && network !== "localhost") {
    throw new Error(`test-flow.js is for local chains only, got "${network}".`);
  }

  const { deployer, sender, recipient, gate, escrow, token } =
    await deployLocal();
  const escrowAddr = await escrow.getAddress();
  const tokenAddr = await token.getAddress();

  const bal = async (addr) => await token.balanceOf(addr);

  console.log("\n== Step 0: mint demo balances ==");
  await token.mint(sender.address, SHARE * 100n);
  assertEq(await bal(sender.address), SHARE * 100n, "sender holds 100 shares");
  assertEq(await bal(escrowAddr), 0n, "escrow holds nothing");
  assertEq(await bal(recipient.address), 0n, "recipient holds nothing");

  console.log("\n== Step 1: sender creates a gift ==");
  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const expiry = now + 30 * 86400;
  await token.connect(sender).approve(escrowAddr, SHARE * 10n);
  await escrow
    .connect(sender)
    .createGift(recipient.address, tokenAddr, SHARE * 10n, 0, expiry, "For you!");
  assertEq(await bal(sender.address), SHARE * 90n, "10 shares left the sender");
  assertEq(await bal(escrowAddr), SHARE * 10n, "escrow holds the gift");
  let gift = await escrow.getGift(1n);
  assertEq(gift.status, 0n, "status is Pending");

  console.log("\n== Step 2: recipient claims it ==");
  const success = await escrow.connect(recipient).claimGift.staticCall(1n);
  assertEq(success, true, "claimGift returns true");
  await escrow.connect(recipient).claimGift(1n);
  assertEq(await bal(recipient.address), SHARE * 10n, "recipient received 10 shares");
  assertEq(await bal(escrowAddr), 0n, "escrow is empty again");
  gift = await escrow.getGift(1n);
  assertEq(gift.status, 1n, "status is Claimed");

  console.log("\n== Step 3: sender creates a second gift ==");
  await token.connect(sender).approve(escrowAddr, SHARE * 10n);
  await escrow
    .connect(sender)
    .createGift(recipient.address, tokenAddr, SHARE * 10n, 0, expiry, "Another one");
  assertEq(await bal(sender.address), SHARE * 80n, "sender is down 20 total");
  assertEq(await bal(escrowAddr), SHARE * 10n, "escrow holds gift 2");

  console.log("\n== Step 4: admin blocks the recipient ==");
  await gate.connect(deployer).blockAddress(recipient.address);
  assertEq(
    await gate.blockedAddresses(recipient.address),
    true,
    "recipient is on the app blocklist"
  );

  console.log("\n== Step 5: recipient tries to claim (refusal case) ==");
  const refusedResult = await escrow.connect(recipient).claimGift.staticCall(2n);
  assertEq(refusedResult, false, "claimGift returns false, does NOT revert");
  const tx = await escrow.connect(recipient).claimGift(2n);
  const receipt = await tx.wait();
  const refusedEvent = receipt.logs.find(
    (l) => l.fragment && l.fragment.name === "GiftRefused"
  );
  assert(refusedEvent !== undefined, "GiftRefused event was emitted");
  assertEq(refusedEvent.args.code, 5n, "event carries ClaimCode 5 (AdminBlocked)");
  gift = await escrow.getGift(2n);
  assertEq(gift.status, 2n, "status is Refused");
  assertEq(gift.refusalReason, 5n, "refusalReason stores the mapped ClaimCode 5");
  assertEq(await bal(escrowAddr), SHARE * 10n, "tokens did NOT move, still in escrow");
  assertEq(await bal(recipient.address), SHARE * 10n, "recipient got nothing new");

  console.log("\n== Step 6: sender refunds the refused gift ==");
  await escrow.connect(sender).refundGift(2n);
  assertEq(await bal(sender.address), SHARE * 90n, "sender has 90 shares back");
  assertEq(await bal(escrowAddr), 0n, "escrow is empty");
  gift = await escrow.getGift(2n);
  assertEq(gift.status, 3n, "status is Refunded");

  console.log("\n== Step 7: final ledger ==");
  assertEq(await bal(sender.address), SHARE * 90n, "sender: 90 shares");
  assertEq(await bal(recipient.address), SHARE * 10n, "recipient: 10 shares");
  assertEq(await bal(escrowAddr), 0n, "escrow: 0 shares");
  assertEq(
    await token.totalSupply(),
    SHARE * 100n,
    "total supply unchanged: 100 shares, nothing minted or burned by the product"
  );

  console.log(`\n${checks - failures}/${checks} checks passed.`);
  if (failures > 0) {
    process.exitCode = 1;
    console.log("FLOW FAILED");
  } else {
    console.log("FLOW PASSED: create -> claim, and create -> block -> refuse -> refund.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
