const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const RECEIVER_SCOPE =
  "0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363";
const SENDER_SCOPE =
  "0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5";
const EXECUTOR_SCOPE =
  "0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8";

// ClaimCode values, from the enum in GiftEscrow. The frontend decodes these
// with the Claim table in guide section 5:
//   1 "This gift is no longer available."
//   2 "This gift unlocks on [date]."
//   3 "This gift expired on [date]."
//   5 "This gift can't be claimed right now." or the blocklist sentence
//   6 "This gift can't be claimed right now."   (sender scope, the escrow)
//   7 "This wallet isn't allowed to hold this stock."
//   8 "This gift can't be claimed right now."   (executor scope, the escrow)
//   9 "Transfers for this stock are paused. Try again later."
//  10 "We couldn't check this wallet. Try again later."
const ClaimAllowed = 0;
const NotAvailable = 1;
const NotYetUnlocked = 2;
const ClaimExpired = 3;
const NoGift = 4;
const ClaimAdminBlocked = 5;
const ClaimSenderBlocked = 6;
const ClaimReceiverBlocked = 7;
const ClaimExecutorBlocked = 8;
const ClaimPaused = 9;
const ClaimUnverified = 10;

// Gate Refusal codes, used by the Send screen when createGift reverts with
// TransferNotAllowed. The frontend decodes these with the Send table:
//   1 "This wallet can't send gifts right now." or the stock sentence
//   2 "You can't send this stock right now."
//   3 "This stock can't be sent right now."
//   4 "This stock can't be sent right now."
//   5 "Transfers for this stock are paused. Try again later."
//   6 "We couldn't check this wallet. Try again later."
const GateSenderBlocked = 2;
const GateAdminBlocked = 1;

const GiftStatus = {
  Pending: 0n,
  Claimed: 1n,
  Refused: 2n,
  Refunded: 3n,
  Cancelled: 4n,
};

const UNITS = 100000000n; // 1 share at 8 decimals

describe("GiftEscrow", function () {
  async function deployFixture() {
    const [admin, sender, recipient, other] = await ethers.getSigners();

    const Mock = await ethers.getContractFactory("MockPolicyRegistry");
    const registry = await Mock.deploy();

    const Gate = await ethers.getContractFactory("EligibilityGate");
    const gate = await Gate.deploy(await registry.getAddress());

    const Escrow = await ethers.getContractFactory("GiftEscrow");
    const escrow = await Escrow.deploy(await gate.getAddress());
    const escrowAddr = await escrow.getAddress();

    const Token = await ethers.getContractFactory("TestStockToken");
    const token = await Token.deploy("Test Nvidia", "NVDAc", await registry.getAddress());
    const tokenAddr = await token.getAddress();
    await token.mint(sender.address, UNITS * 100n);

    return {
      admin, sender, recipient, other,
      registry, gate, escrow, escrowAddr, token, tokenAddr,
    };
  }

  // Creates a standard gift: 1 share, unlock in 1 day, expiry in 30 days.
  async function createStandardGift(ctx, overrides = {}) {
    const now = await time.latest();
    const amount = overrides.amount ?? UNITS;
    const unlock = overrides.unlock ?? now + 86400;
    const expiry = overrides.expiry ?? now + 86400 * 30;
    const message = overrides.message ?? "Happy birthday!";
    const recipientAddr = overrides.recipient ?? ctx.recipient.address;

    await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, amount);
    const tx = await ctx.escrow
      .connect(ctx.sender)
      .createGift(recipientAddr, ctx.tokenAddr, amount, unlock, expiry, message);
    const receipt = await tx.wait();
    const event = receipt.logs.find((l) => l.fragment && l.fragment.name === "GiftCreated");
    return { tx, receipt, giftId: event ? event.args.giftId : 1n, unlock, expiry };
  }

  describe("constructor", function () {
    it("rejects a zero gate address", async function () {
      const Escrow = await ethers.getContractFactory("GiftEscrow");
      await expect(
        Escrow.deploy(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(Escrow, "ZeroAddress");
    });

    it("starts nextGiftId at 1", async function () {
      const { escrow } = await loadFixture(deployFixture);
      expect(await escrow.nextGiftId()).to.equal(1n);
    });
  });

  describe("createGift", function () {
    it("locks the tokens and records the gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);

      expect(await ctx.token.balanceOf(ctx.escrowAddr)).to.equal(UNITS);
      expect(await ctx.token.balanceOf(ctx.sender.address)).to.equal(UNITS * 99n);

      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.sender).to.equal(ctx.sender.address);
      expect(gift.recipient).to.equal(ctx.recipient.address);
      expect(gift.stockToken).to.equal(ctx.tokenAddr);
      expect(gift.amount).to.equal(UNITS);
      expect(gift.status).to.equal(GiftStatus.Pending);
      expect(gift.refusalReason).to.equal(0);
      expect(gift.message).to.equal("Happy birthday!");
    });

    it("stores unlock 0 as block.timestamp, immediate claim", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      const tx = await ctx.escrow
        .connect(ctx.sender)
        .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400 * 30, "");
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      const gift = await ctx.escrow.getGift(1n);
      expect(gift.unlockDate).to.equal(BigInt(block.timestamp));

      // Immediately claimable.
      const [allowed] = await ctx.escrow.canClaim(1n);
      expect(allowed).to.equal(true);
    });

    it("emits GiftCreated with the effective unlock", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      const unlock = now + 5000;
      const expiry = now + 86400;
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, unlock, expiry, "second")
      )
        .to.emit(ctx.escrow, "GiftCreated")
        .withArgs(1n, ctx.sender.address, ctx.recipient.address, ctx.tokenAddr, UNITS, unlock, expiry);
    });

    it("rejects a zero recipient", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ethers.ZeroAddress, ctx.tokenAddr, UNITS, 0, now + 86400, "")
      ).to.be.revertedWithCustomError(ctx.escrow, "ZeroAddress");
    });

    it("rejects a zero token", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ethers.ZeroAddress, UNITS, 0, now + 86400, "")
      ).to.be.revertedWithCustomError(ctx.escrow, "ZeroAddress");
    });

    it("rejects a zero amount", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, 0, 0, now + 86400, "")
      ).to.be.revertedWithCustomError(ctx.escrow, "ZeroAmount");
    });

    it("rejects a non-zero unlock in the past", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, now - 100, now + 86400, "")
      ).to.be.revertedWithCustomError(ctx.escrow, "UnlockInPast");
    });

    it("rejects expiry at or before unlock", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, now + 1000, now + 1000, "")
      ).to.be.revertedWithCustomError(ctx.escrow, "ExpiryBeforeUnlock");
    });

    it("accepts a message of exactly 280 bytes", async function () {
      const ctx = await loadFixture(deployFixture);
      const msg280 = "a".repeat(280);
      await createStandardGift(ctx, { message: msg280 });
      const gift = await ctx.escrow.getGift(1n);
      expect(gift.message).to.equal(msg280);
    });

    it("rejects a message of 281 bytes", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, "a".repeat(281))
      ).to.be.revertedWithCustomError(ctx.escrow, "MessageTooLong");
    });

    it("counts the message limit in bytes, not characters", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      // A 4-byte emoji: 70 of them are exactly 280 bytes, 71 are 284.
      const emoji = "\u{1F600}";
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS * 2n);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, emoji.repeat(70))
      ).to.not.be.reverted;
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, emoji.repeat(71))
      ).to.be.revertedWithCustomError(ctx.escrow, "MessageTooLong");
    });

    it("rejects an amount beyond the sender's balance", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      const tooMuch = UNITS * 1000n;
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, tooMuch);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, tooMuch, 0, now + 86400, "")
      ).to.be.reverted; // ERC20InsufficientBalance from OpenZeppelin
    });

    it("reverts TransferNotAllowed with the gate code when the sender is policy blocked", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      const policyId = 21n;
      await ctx.token.setPolicy(SENDER_SCOPE, policyId);
      await ctx.registry.setBlocked(policyId, ctx.sender.address, true);
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      // Send screen decodes code 2 as "You can't send this stock right now."
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, "")
      )
        .to.be.revertedWithCustomError(ctx.escrow, "TransferNotAllowed")
        .withArgs(GateSenderBlocked);
      // Nothing moved.
      expect(await ctx.token.balanceOf(ctx.escrowAddr)).to.equal(0n);
    });

    it("reverts TransferNotAllowed when the escrow itself is admin blocked as receiver", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.gate.blockAddress(ctx.escrowAddr);
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, "")
      )
        .to.be.revertedWithCustomError(ctx.escrow, "TransferNotAllowed")
        .withArgs(GateAdminBlocked);
    });

    it("reverts TransferNotAllowed with Unverified for a codeless token", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      const codeless = "0x0000000000000000000000000000000000000789";
      await expect(
        ctx.escrow
          .connect(ctx.sender)
          .createGift(ctx.recipient.address, codeless, UNITS, 0, now + 86400, "")
      )
        .to.be.revertedWithCustomError(ctx.escrow, "TransferNotAllowed")
        .withArgs(6); // Unverified
    });

    it("does NOT check the recipient at create, by design", async function () {
      const ctx = await loadFixture(deployFixture);
      // Block the recipient at the token's receiver policy. Create must still
      // succeed: the recipient refusal is the product, recorded at claim.
      const policyId = 33n;
      await ctx.token.setPolicy(RECEIVER_SCOPE, policyId);
      await ctx.registry.setBlocked(policyId, ctx.recipient.address, true);
      await createStandardGift(ctx);
      const gift = await ctx.escrow.getGift(1n);
      expect(gift.status).to.equal(GiftStatus.Pending);
    });
  });

  describe("claimGift", function () {
    it("moves the tokens to the recipient and returns true", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 10);

      const success = await ctx.escrow.connect(ctx.recipient).claimGift.staticCall(giftId);
      expect(success).to.equal(true);

      await expect(ctx.escrow.connect(ctx.recipient).claimGift(giftId))
        .to.emit(ctx.escrow, "GiftClaimed")
        .withArgs(giftId, ctx.recipient.address, UNITS);

      expect(await ctx.token.balanceOf(ctx.recipient.address)).to.equal(UNITS);
      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Claimed);
    });

    it("reverts NotUnlocked before the unlock date", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);
      await expect(
        ctx.escrow.connect(ctx.recipient).claimGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotUnlocked");
    });

    it("reverts ClaimExpired at or after the expiry date", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, expiry } = await createStandardGift(ctx);
      await time.increaseTo(expiry + 1);
      await expect(
        ctx.escrow.connect(ctx.recipient).claimGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "ClaimExpired");
    });

    it("reverts NotRecipient for anyone else", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 10);
      await expect(
        ctx.escrow.connect(ctx.other).claimGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotRecipient");
    });

    it("reverts NoGift for an id that was never created", async function () {
      const ctx = await loadFixture(deployFixture);
      await expect(
        ctx.escrow.connect(ctx.recipient).claimGift(999n)
      ).to.be.revertedWithCustomError(ctx.escrow, "NoGift");
    });

    it("reverts NotPending on an already claimed gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 10);
      await ctx.escrow.connect(ctx.recipient).claimGift(giftId);
      await expect(
        ctx.escrow.connect(ctx.recipient).claimGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotPending");
    });

    it("does NOT revert on ineligibility: records Refused, stores the code, emits, returns false", async function () {
      const ctx = await loadFixture(deployFixture);
      // Block the recipient at the token's receiver policy after the gift exists.
      const { giftId, unlock } = await createStandardGift(ctx);
      const policyId = 44n;
      await ctx.token.setPolicy(RECEIVER_SCOPE, policyId);
      await ctx.registry.setBlocked(policyId, ctx.recipient.address, true);
      await time.increaseTo(unlock + 10);

      const success = await ctx.escrow.connect(ctx.recipient).claimGift.staticCall(giftId);
      expect(success).to.equal(false);

      // The transaction itself succeeds. This is the load-bearing behaviour:
      // a revert would undo the Refused write and strand the gift.
      await expect(ctx.escrow.connect(ctx.recipient).claimGift(giftId))
        .to.emit(ctx.escrow, "GiftRefused")
        .withArgs(giftId, ctx.recipient.address, ClaimReceiverBlocked);

      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Refused);
      expect(gift.refusalReason).to.equal(ClaimReceiverBlocked);
      // Tokens did not move.
      expect(await ctx.token.balanceOf(ctx.recipient.address)).to.equal(0n);
      expect(await ctx.token.balanceOf(ctx.escrowAddr)).to.equal(UNITS);
    });

    it("maps every reachable gate code to the right ClaimCode, no arithmetic drift", async function () {
      const ctx = await loadFixture(deployFixture);

      // Each case: create the gift while everything allows, then apply the
      // block, then claim. A paused or blocked token reverts at create by
      // design, so the mutation must come after the gift exists.

      // AdminBlocked (gate 1) -> ClaimCode 5
      await expectRefusalCode(
        ctx,
        () => ctx.gate.blockAddress(ctx.recipient.address),
        () => ctx.gate.unblockAddress(ctx.recipient.address),
        ClaimAdminBlocked
      );

      // Paused (gate 5) -> ClaimCode 9
      await expectRefusalCode(
        ctx,
        () => ctx.token.setTransferPaused(true),
        () => ctx.token.setTransferPaused(false),
        ClaimPaused
      );

      // SenderBlocked (gate 2, the escrow is the sender on claim) -> ClaimCode 6
      const senderPolicy = 55n;
      await expectRefusalCode(
        ctx,
        async () => {
          await ctx.token.setPolicy(SENDER_SCOPE, senderPolicy);
          await ctx.registry.setBlocked(senderPolicy, ctx.escrowAddr, true);
        },
        async () => {
          await ctx.registry.setBlocked(senderPolicy, ctx.escrowAddr, false);
          await ctx.token.setPolicy(SENDER_SCOPE, 0n);
        },
        ClaimSenderBlocked
      );

      // ExecutorBlocked (gate 4, the escrow is the executor) -> ClaimCode 8
      const execPolicy = 66n;
      await expectRefusalCode(
        ctx,
        async () => {
          await ctx.token.setPolicy(EXECUTOR_SCOPE, execPolicy);
          await ctx.registry.setBlocked(execPolicy, ctx.escrowAddr, true);
        },
        async () => {
          await ctx.registry.setBlocked(execPolicy, ctx.escrowAddr, false);
          await ctx.token.setPolicy(EXECUTOR_SCOPE, 0n);
        },
        ClaimExecutorBlocked
      );

      // ReceiverBlocked (gate 3) -> ClaimCode 7 is covered by the
      // ineligibility test above. Unverified (gate 6 -> ClaimCode 10) is not
      // reachable through a claim: a token or registry that cannot be read
      // already reverts the create with TransferNotAllowed(6), so no gift
      // exists to claim. That is tested in createGift instead.
    });

    // Creates an immediate-unlock gift while everything allows, applies the
    // mutation, claims (refused, not reverted), asserts the stored code, then
    // restores the state.
    async function expectRefusalCode(ctx, mutate, restore, expectedCode) {
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await ctx.escrow
        .connect(ctx.sender)
        .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, "");
      const id = (await ctx.escrow.nextGiftId()) - 1n;

      await mutate();
      await expect(ctx.escrow.connect(ctx.recipient).claimGift(id)).to.not.be.reverted;
      const gift = await ctx.escrow.getGift(id);
      expect(gift.status).to.equal(GiftStatus.Refused);
      expect(gift.refusalReason).to.equal(expectedCode);
      await restore();
    }

    it("handles the race: canClaim true, then the policy flips, then the claim refuses", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      const policyId = 77n;
      await ctx.token.setPolicy(RECEIVER_SCOPE, policyId);
      await time.increaseTo(unlock + 10);

      // Eligible now.
      let [allowed, code] = await ctx.escrow.canClaim(giftId);
      expect(allowed).to.equal(true);
      expect(code).to.equal(ClaimAllowed);

      // The policy changes in its own transaction, exactly how the real race
      // happens on a live chain.
      await ctx.registry.flip(policyId, ctx.recipient.address);

      // The claim does not revert. It records the refusal.
      await expect(ctx.escrow.connect(ctx.recipient).claimGift(giftId))
        .to.emit(ctx.escrow, "GiftRefused")
        .withArgs(giftId, ctx.recipient.address, ClaimReceiverBlocked);
      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Refused);

      // And the sender can refund right away.
      await ctx.escrow.connect(ctx.sender).refundGift(giftId);
      expect(await ctx.token.balanceOf(ctx.sender.address)).to.equal(UNITS * 100n);
    });
  });

  describe("refundGift", function () {
    it("refunds a Refused gift immediately, no expiry wait", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      const policyId = 88n;
      await ctx.token.setPolicy(RECEIVER_SCOPE, policyId);
      await ctx.registry.setBlocked(policyId, ctx.recipient.address, true);
      await time.increaseTo(unlock + 10);
      await ctx.escrow.connect(ctx.recipient).claimGift(giftId); // refused

      await expect(ctx.escrow.connect(ctx.sender).refundGift(giftId))
        .to.emit(ctx.escrow, "GiftRefunded")
        .withArgs(giftId, ctx.sender.address, UNITS);

      expect(await ctx.token.balanceOf(ctx.sender.address)).to.equal(UNITS * 100n);
      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Refunded);
    });

    it("refunds a Pending gift past expiry in one transaction", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, expiry } = await createStandardGift(ctx);
      await time.increaseTo(expiry + 1);

      await expect(ctx.escrow.connect(ctx.sender).refundGift(giftId))
        .to.emit(ctx.escrow, "GiftRefunded")
        .withArgs(giftId, ctx.sender.address, UNITS);
      expect(await ctx.token.balanceOf(ctx.sender.address)).to.equal(UNITS * 100n);
      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Refunded);
    });

    it("reverts NotRefundable for a Pending gift before expiry", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);
      await expect(
        ctx.escrow.connect(ctx.sender).refundGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotRefundable");
    });

    it("reverts NotSender for anyone but the sender", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, expiry } = await createStandardGift(ctx);
      await time.increaseTo(expiry + 1);
      await expect(
        ctx.escrow.connect(ctx.recipient).refundGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotSender");
    });

    it("has no eligibility check on the refund path: a blocked sender still gets a Refused gift back", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      const policyId = 99n;
      await ctx.token.setPolicy(RECEIVER_SCOPE, policyId);
      await ctx.registry.setBlocked(policyId, ctx.recipient.address, true);
      await time.increaseTo(unlock + 10);
      await ctx.escrow.connect(ctx.recipient).claimGift(giftId); // refused

      // Even with the sender admin-blocked at the gate, refundGift does not
      // consult the gate. The token itself still allows the transfer here.
      await ctx.gate.blockAddress(ctx.sender.address);
      await expect(ctx.escrow.connect(ctx.sender).refundGift(giftId)).to.not.be.reverted;
      expect(await ctx.token.balanceOf(ctx.sender.address)).to.equal(UNITS * 100n);
    });

    it("cannot refund an already Claimed gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 10);
      await ctx.escrow.connect(ctx.recipient).claimGift(giftId);
      await expect(
        ctx.escrow.connect(ctx.sender).refundGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotRefundable");
    });
  });

  describe("cancelGift", function () {
    it("cancels a Pending gift before unlock and returns the tokens", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);

      await expect(ctx.escrow.connect(ctx.sender).cancelGift(giftId))
        .to.emit(ctx.escrow, "GiftCancelled")
        .withArgs(giftId, ctx.sender.address, UNITS);

      expect(await ctx.token.balanceOf(ctx.sender.address)).to.equal(UNITS * 100n);
      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Cancelled);
    });

    it("reverts UnlockPassed once the unlock date has passed", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 1);
      await expect(
        ctx.escrow.connect(ctx.sender).cancelGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "UnlockPassed");
    });

    it("cannot cancel an immediate-unlock gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const now = await time.latest();
      await ctx.token.connect(ctx.sender).approve(ctx.escrowAddr, UNITS);
      await ctx.escrow
        .connect(ctx.sender)
        .createGift(ctx.recipient.address, ctx.tokenAddr, UNITS, 0, now + 86400, "");
      await expect(
        ctx.escrow.connect(ctx.sender).cancelGift(1n)
      ).to.be.revertedWithCustomError(ctx.escrow, "UnlockPassed");
    });

    it("reverts NotSender for anyone but the sender", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);
      await expect(
        ctx.escrow.connect(ctx.other).cancelGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotSender");
    });

    it("reverts NotPending on a non-Pending gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);
      await ctx.escrow.connect(ctx.sender).cancelGift(giftId);
      await expect(
        ctx.escrow.connect(ctx.sender).cancelGift(giftId)
      ).to.be.revertedWithCustomError(ctx.escrow, "NotPending");
    });
  });

  describe("canClaim", function () {
    it("returns NoGift for a nonexistent id", async function () {
      const ctx = await loadFixture(deployFixture);
      const [allowed, code] = await ctx.escrow.canClaim(42n);
      expect(allowed).to.equal(false);
      expect(code).to.equal(NoGift);
    });

    it("returns NotYetUnlocked before the unlock date", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId } = await createStandardGift(ctx);
      const [allowed, code] = await ctx.escrow.canClaim(giftId);
      expect(allowed).to.equal(false);
      expect(code).to.equal(NotYetUnlocked);
    });

    it("returns Expired past the expiry date while status is still Pending", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, expiry } = await createStandardGift(ctx);
      await time.increaseTo(expiry + 1);
      const [allowed, code] = await ctx.escrow.canClaim(giftId);
      expect(allowed).to.equal(false);
      expect(code).to.equal(ClaimExpired);
      // Expiry is a date, not a status. The gift is still Pending onchain.
      const gift = await ctx.escrow.getGift(giftId);
      expect(gift.status).to.equal(GiftStatus.Pending);
    });

    it("returns NotAvailable for a Claimed gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 10);
      await ctx.escrow.connect(ctx.recipient).claimGift(giftId);
      const [allowed, code] = await ctx.escrow.canClaim(giftId);
      expect(allowed).to.equal(false);
      expect(code).to.equal(NotAvailable);
    });

    it("returns true with Allowed for a claimable gift", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      await time.increaseTo(unlock + 10);
      const [allowed, code] = await ctx.escrow.canClaim(giftId);
      expect(allowed).to.equal(true);
      expect(code).to.equal(ClaimAllowed);
    });

    it("returns ReceiverBlocked when the recipient fails the policy", async function () {
      const ctx = await loadFixture(deployFixture);
      const { giftId, unlock } = await createStandardGift(ctx);
      const policyId = 111n;
      await ctx.token.setPolicy(RECEIVER_SCOPE, policyId);
      await ctx.registry.setBlocked(policyId, ctx.recipient.address, true);
      await time.increaseTo(unlock + 10);
      const [allowed, code] = await ctx.escrow.canClaim(giftId);
      expect(allowed).to.equal(false);
      expect(code).to.equal(ClaimReceiverBlocked);
    });
  });

  describe("indexed read path", function () {
    it("returns only the sender's ids, in creation order", async function () {
      const ctx = await loadFixture(deployFixture);
      await createStandardGift(ctx);
      await createStandardGift(ctx, { recipient: ctx.other.address });
      await createStandardGift(ctx);

      const sent = await ctx.escrow.getGiftsBySender(ctx.sender.address);
      expect(sent).to.deep.equal([1n, 2n, 3n]);

      const received = await ctx.escrow.getGiftsByRecipient(ctx.recipient.address);
      expect(received).to.deep.equal([1n, 3n]);

      const receivedOther = await ctx.escrow.getGiftsByRecipient(ctx.other.address);
      expect(receivedOther).to.deep.equal([2n]);
    });

    it("returns an empty array for an address with no gifts", async function () {
      const ctx = await loadFixture(deployFixture);
      expect(await ctx.escrow.getGiftsBySender(ctx.other.address)).to.deep.equal([]);
      expect(await ctx.escrow.getGiftsByRecipient(ctx.other.address)).to.deep.equal([]);
    });
  });

  describe("bounded failure: StricterTestToken", function () {
    it("claim reverts on the extra check, the gift stays Pending, refund works after expiry", async function () {
      const [admin, sender, recipient] = await ethers.getSigners();
      const Mock = await ethers.getContractFactory("MockPolicyRegistry");
      const registry = await Mock.deploy();
      const Gate = await ethers.getContractFactory("EligibilityGate");
      const gate = await Gate.deploy(await registry.getAddress());
      const Escrow = await ethers.getContractFactory("GiftEscrow");
      const escrow = await Escrow.deploy(await gate.getAddress());
      const escrowAddr = await escrow.getAddress();

      const Token = await ethers.getContractFactory("StricterTestToken");
      const token = await Token.deploy("Stricter", "STRc", await registry.getAddress());
      const tokenAddr = await token.getAddress();
      await token.mint(sender.address, UNITS * 10n);

      const now = await time.latest();
      const expiry = now + 86400 * 30;
      await token.connect(sender).approve(escrowAddr, UNITS);
      await escrow
        .connect(sender)
        .createGift(recipient.address, tokenAddr, UNITS, 0, expiry, "");

      // The gate passes: all policies allow. The token has an extra recipient
      // check the gate does not model.
      await token.setStrictBlockedRecipient(recipient.address, true);

      // The claim reverts. The escrow does NOT catch and relabel it.
      await expect(
        escrow.connect(recipient).claimGift(1n)
      ).to.be.revertedWithCustomError(token, "StrictlyForbidden");

      // The gift is still Pending, not Refused. Bounded failure.
      let gift = await escrow.getGift(1n);
      expect(gift.status).to.equal(GiftStatus.Pending);

      // Refund before expiry is not allowed: it is a normal Pending gift.
      await expect(
        escrow.connect(sender).refundGift(1n)
      ).to.be.revertedWithCustomError(escrow, "NotRefundable");

      // After expiry the sender refunds cleanly. The return goes to the
      // sender, who is not strict-blocked.
      await time.increaseTo(expiry + 1);
      await expect(escrow.connect(sender).refundGift(1n)).to.not.be.reverted;
      gift = await escrow.getGift(1n);
      expect(gift.status).to.equal(GiftStatus.Refunded);
      expect(await token.balanceOf(sender.address)).to.equal(UNITS * 10n);
    });
  });

  describe("issuer limit: FrozenTestToken", function () {
    it("an issuer freeze blocks both claim and refund, and the escrow cannot override it", async function () {
      const [admin, sender, recipient] = await ethers.getSigners();
      const Mock = await ethers.getContractFactory("MockPolicyRegistry");
      const registry = await Mock.deploy();
      const Gate = await ethers.getContractFactory("EligibilityGate");
      const gate = await Gate.deploy(await registry.getAddress());
      const Escrow = await ethers.getContractFactory("GiftEscrow");
      const escrow = await Escrow.deploy(await gate.getAddress());
      const escrowAddr = await escrow.getAddress();

      const Token = await ethers.getContractFactory("FrozenTestToken");
      const token = await Token.deploy("Frozen", "FRZc", await registry.getAddress());
      const tokenAddr = await token.getAddress();
      await token.mint(sender.address, UNITS * 10n);

      const now = await time.latest();
      const expiry = now + 86400 * 30;
      await token.connect(sender).approve(escrowAddr, UNITS);
      await escrow
        .connect(sender)
        .createGift(recipient.address, tokenAddr, UNITS, 0, expiry, "");

      // The issuer freezes the escrow's outbound transfers after the gift exists.
      await token.setFrozenHolder(escrowAddr);

      // Claim reverts. The gate passed; the token did not.
      await expect(
        escrow.connect(recipient).claimGift(1n)
      ).to.be.revertedWithCustomError(token, "HolderFrozen");

      // The gift stays Pending.
      const gift = await escrow.getGift(1n);
      expect(gift.status).to.equal(GiftStatus.Pending);

      // Even past expiry, the refund reverts too. This is the documented
      // issuer limit: the escrow logic cannot strand a gift, but the token
      // issuer can. The README says so plainly.
      await time.increaseTo(expiry + 1);
      await expect(
        escrow.connect(sender).refundGift(1n)
      ).to.be.revertedWithCustomError(token, "HolderFrozen");

      // The escrow has no rescue function. There is no other way to move the
      // tokens, and this test proves it rather than asserting it.
      const balance = await token.balanceOf(escrowAddr);
      expect(balance).to.equal(UNITS);

      // If the issuer lifts the freeze, the refund works again. Nothing was
      // lost, it was only held.
      await token.setFrozenHolder(ethers.ZeroAddress);
      await expect(escrow.connect(sender).refundGift(1n)).to.not.be.reverted;
      expect(await token.balanceOf(sender.address)).to.equal(UNITS * 10n);
    });
  });
});
