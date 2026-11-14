// Phase 2, Step 2.3: expiry and cancel flows on a local chain, with
// assertions. Proves the two remaining demo beats: a Pending gift past
// expiry refunds in ONE transaction, and cancel works before unlock but is
// impossible after it.
//
// Run: npx hardhat run scripts/test-expiry-cancel.js

const { ethers } = require("hardhat");
const { deployLocal } = require("./deploy.js");

const SHARE = 100000000n; // 1 share at 8 decimals
const DAY = 86400;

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

async function expectRevert(promise, errorName, label) {
  checks++;
  try {
    await promise;
    failures++;
    console.log(`  FAIL ${label} (did not revert)`);
  } catch (err) {
    const short = (err.shortMessage || err.message || "").slice(0, 120);
    if (err instanceof Error && short.includes(errorName)) {
      console.log(`  ok  ${label}`);
    } else {
      failures++;
      console.log(`  FAIL ${label} (wrong error: ${short})`);
    }
  }
}

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "hardhat" && network !== "localhost") {
    throw new Error(
      `test-expiry-cancel.js is for local chains only, got "${network}".`
    );
  }

  const { sender, recipient, escrow, token } = await deployLocal();
  const escrowAddr = await escrow.getAddress();
  const tokenAddr = await token.getAddress();
  const bal = async (addr) => await token.balanceOf(addr);

  await token.mint(sender.address, SHARE * 100n);

  console.log("\n== Part 1: expiry refund in one transaction ==");
  let now = (await ethers.provider.getBlock("latest")).timestamp;
  const unlock = now + DAY; // unlocks in 1 day
  const expiry = now + 2 * DAY; // expires in 2 days

  await token.connect(sender).approve(escrowAddr, SHARE * 10n);
  await escrow
    .connect(sender)
    .createGift(recipient.address, tokenAddr, SHARE * 10n, unlock, expiry, "See you soon");
  assertEq(await bal(escrowAddr), SHARE * 10n, "escrow holds the gift");

  // Before unlock the recipient cannot claim.
  await expectRevert(
    escrow.connect(recipient).claimGift(1n),
    "NotUnlocked",
    "claim before unlock reverts NotUnlocked"
  );

  // Before expiry the sender cannot refund. The sender has no early exit.
  await expectRevert(
    escrow.connect(sender).refundGift(1n),
    "NotRefundable",
    "refund of a Pending gift before expiry reverts NotRefundable"
  );

  // Fast-forward past expiry. Nothing is written onchain by the passage of
  // time: expiry is a date check, not a status.
  await ethers.provider.send("evm_increaseTime", [2 * DAY + 10]);
  await ethers.provider.send("evm_mine");

  let gift = await escrow.getGift(1n);
  assertEq(gift.status, 0n, "status is STILL Pending past expiry (no Expired state)");

  const canClaimResult = await escrow.canClaim(1n);
  assertEq(canClaimResult.allowed, false, "canClaim says no");
  assertEq(canClaimResult.code, 3n, "canClaim code is 3 (Expired)");

  // One transaction: no checkExpiry step first.
  await escrow.connect(sender).refundGift(1n);
  gift = await escrow.getGift(1n);
  assertEq(gift.status, 3n, "status is Refunded");
  assertEq(await bal(sender.address), SHARE * 100n, "sender has all 100 shares back");
  assertEq(await bal(escrowAddr), 0n, "escrow is empty");

  console.log("\n== Part 2: cancel before unlock ==");
  now = (await ethers.provider.getBlock("latest")).timestamp;
  await token.connect(sender).approve(escrowAddr, SHARE * 5n);
  await escrow
    .connect(sender)
    .createGift(recipient.address, tokenAddr, SHARE * 5n, now + DAY, now + 3 * DAY, "Oops, wrong address");
  assertEq(await bal(escrowAddr), SHARE * 5n, "escrow holds gift 2");

  await escrow.connect(sender).cancelGift(2n);
  gift = await escrow.getGift(2n);
  assertEq(gift.status, 4n, "status is Cancelled");
  assertEq(await bal(sender.address), SHARE * 100n, "sender got the 5 shares back");
  assertEq(await bal(escrowAddr), 0n, "escrow is empty");

  console.log("\n== Part 3: cancel closes at unlock ==");
  now = (await ethers.provider.getBlock("latest")).timestamp;
  await token.connect(sender).approve(escrowAddr, SHARE * 5n);
  await escrow
    .connect(sender)
    .createGift(recipient.address, tokenAddr, SHARE * 5n, now + DAY, now + 3 * DAY, "Locked in");

  await ethers.provider.send("evm_increaseTime", [DAY + 10]);
  await ethers.provider.send("evm_mine");

  await expectRevert(
    escrow.connect(sender).cancelGift(3n),
    "UnlockPassed",
    "cancel after unlock reverts UnlockPassed"
  );
  gift = await escrow.getGift(3n);
  assertEq(gift.status, 0n, "gift 3 is still Pending, untouched by the failed cancel");
  assertEq(await bal(escrowAddr), SHARE * 5n, "the 5 shares are still safe in escrow");

  // And the recipient CAN claim it now, which is exactly why cancel closed.
  const success = await escrow.connect(recipient).claimGift.staticCall(3n);
  assertEq(success, true, "recipient can claim gift 3 after unlock");

  console.log(`\n${checks - failures}/${checks} checks passed.`);
  if (failures > 0) {
    process.exitCode = 1;
    console.log("EXPIRY/CANCEL FAILED");
  } else {
    console.log("EXPIRY/CANCEL PASSED: one-tx expiry refund, cancel window closes at unlock.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
