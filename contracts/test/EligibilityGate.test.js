const { expect } = require("chai");
const { ethers, network } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const SENDER_SCOPE =
  "0xb81736c875ab819dd97f59f2a6542cfb731ad52b4ae15a6f24df2fb02b0327f5";
const RECEIVER_SCOPE =
  "0x8a4b3fa2d8b921852bc0089c6ef0958aa6961897be36fd731330fe2cd23f8363";
const EXECUTOR_SCOPE =
  "0x10be5173aff2a44e748bd9acd8b19fe34689581398a9db7ba2fb671e786ff7d8";

// Refusal codes, from the canonical enum in EligibilityGate.
const Allowed = 0;
const AdminBlocked = 1;
const SenderBlocked = 2;
const ReceiverBlocked = 3;
const ExecutorBlocked = 4;
const Paused = 5;
const Unverified = 6;

describe("EligibilityGate", function () {
  async function deployFixture() {
    const [admin, sender, recipient, executor, other] = await ethers.getSigners();

    const Mock = await ethers.getContractFactory("MockPolicyRegistry");
    const registry = await Mock.deploy();

    const Gate = await ethers.getContractFactory("EligibilityGate");
    const gate = await Gate.deploy(await registry.getAddress());

    const Token = await ethers.getContractFactory("TestStockToken");
    const token = await Token.deploy(
      "Test Nvidia",
      "NVDAc",
      await registry.getAddress()
    );

    return {
      admin,
      sender,
      recipient,
      executor,
      other,
      registry,
      gate,
      token,
      tokenAddr: await token.getAddress(),
      registryAddr: await registry.getAddress(),
    };
  }

  describe("constructor", function () {
    it("rejects a zero registry address", async function () {
      const Gate = await ethers.getContractFactory("EligibilityGate");
      await expect(Gate.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(
        Gate,
        "ZeroAddress"
      );
    });

    it("sets the deployer as admin", async function () {
      const { gate, admin } = await loadFixture(deployFixture);
      expect(await gate.admin()).to.equal(admin.address);
    });
  });

  describe("checkTransfer shape", function () {
    it("returns a bool and a uint8 code, never a string", async function () {
      const { gate, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      const result = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(result.length).to.equal(2);
      expect(result[0]).to.equal(true);
      expect(result.allowed).to.equal(true);
      expect(typeof result[1]).to.equal("bigint");
      expect(result.code).to.equal(BigInt(Allowed));
    });

    it("allows a clean transfer with all default policies", async function () {
      const { gate, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(true);
      expect(code).to.equal(Allowed);
    });
  });

  describe("admin blocklist", function () {
    it("refuses with AdminBlocked when from is blocklisted", async function () {
      const { gate, tokenAddr, admin, sender, recipient, executor } =
        await loadFixture(deployFixture);
      await gate.connect(admin).blockAddress(sender.address);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(AdminBlocked);
    });

    it("refuses with AdminBlocked when to is blocklisted", async function () {
      const { gate, tokenAddr, admin, sender, recipient, executor } =
        await loadFixture(deployFixture);
      await gate.connect(admin).blockAddress(recipient.address);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(AdminBlocked);
    });

    it("refuses with AdminBlocked when executor is blocklisted", async function () {
      const { gate, tokenAddr, admin, sender, recipient, executor } =
        await loadFixture(deployFixture);
      await gate.connect(admin).blockAddress(executor.address);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(AdminBlocked);
    });

    it("emits AddressBlocked and AddressUnblocked", async function () {
      const { gate, admin, other } = await loadFixture(deployFixture);
      await expect(gate.connect(admin).blockAddress(other.address))
        .to.emit(gate, "AddressBlocked")
        .withArgs(other.address);
      await expect(gate.connect(admin).unblockAddress(other.address))
        .to.emit(gate, "AddressUnblocked")
        .withArgs(other.address);
      expect(await gate.blockedAddresses(other.address)).to.equal(false);
    });

    it("rejects blockAddress from a non-admin", async function () {
      const { gate, other, recipient } = await loadFixture(deployFixture);
      await expect(
        gate.connect(other).blockAddress(recipient.address)
      ).to.be.revertedWithCustomError(gate, "NotAdmin");
    });

    it("takes precedence over an allowing token policy", async function () {
      const { gate, tokenAddr, admin, sender, recipient, executor } =
        await loadFixture(deployFixture);
      // Policies all allow by default. The app blocklist must still refuse.
      await gate.connect(admin).blockAddress(recipient.address);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(AdminBlocked);
    });
  });

  describe("pause flag", function () {
    it("refuses with Paused when the transfer pause is set", async function () {
      const { gate, token, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      await token.setTransferPaused(true);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(Paused);
    });

    it("allows again after unpause", async function () {
      const { gate, token, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      await token.setTransferPaused(true);
      await token.setTransferPaused(false);
      const [allowed] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(true);
    });
  });

  describe("the three policy scopes", function () {
    it("refuses with SenderBlocked when from fails its policy", async function () {
      const { gate, token, registry, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      const policyId = 7n;
      await token.setPolicy(SENDER_SCOPE, policyId);
      await registry.setBlocked(policyId, sender.address, true);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(SenderBlocked);
    });

    it("refuses with ReceiverBlocked when to fails its policy", async function () {
      const { gate, token, registry, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      const policyId = 9n;
      await token.setPolicy(RECEIVER_SCOPE, policyId);
      await registry.setBlocked(policyId, recipient.address, true);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(ReceiverBlocked);
    });

    it("refuses with ExecutorBlocked when the executor fails its policy", async function () {
      const { gate, token, registry, tokenAddr, sender, recipient, executor } =
        await loadFixture(deployFixture);
      const policyId = 11n;
      await token.setPolicy(EXECUTOR_SCOPE, policyId);
      await registry.setBlocked(policyId, executor.address, true);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(ExecutorBlocked);
    });

    it("allows everyone else under a one-member blocklist", async function () {
      const { gate, token, registry, tokenAddr, sender, recipient, executor, other } =
        await loadFixture(deployFixture);
      const policyId = 9n;
      await token.setPolicy(RECEIVER_SCOPE, policyId);
      await registry.setBlocked(policyId, recipient.address, true);
      const [allowed, code] = await gate.checkTransfer.staticCall(
        tokenAddr,
        sender.address,
        other.address, // not the blocked one
        executor.address
      );
      expect(allowed).to.equal(true);
      expect(code).to.equal(Allowed);
    });
  });

  describe("fail closed", function () {
    it("returns Unverified for a token address with no code", async function () {
      const { gate, sender, recipient, executor } = await loadFixture(deployFixture);
      const codeless = "0x0000000000000000000000000000000000000123";
      const [allowed, code] = await gate.checkTransfer.staticCall(
        codeless,
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(Unverified);
    });

    it("returns Unverified when the registry address has no code", async function () {
      const { sender, recipient, executor } = await loadFixture(deployFixture);
      const Token = await ethers.getContractFactory("TestStockToken");
      // A token deployed against a real registry, but a gate pointed at nothing.
      const Mock = await ethers.getContractFactory("MockPolicyRegistry");
      const registry = await Mock.deploy();
      const token = await Token.deploy("T", "T", await registry.getAddress());

      const Gate = await ethers.getContractFactory("EligibilityGate");
      const badGate = await Gate.deploy(
        "0x0000000000000000000000000000000000000456"
      );
      const [allowed, code] = await badGate.checkTransfer.staticCall(
        await token.getAddress(),
        sender.address,
        recipient.address,
        executor.address
      );
      expect(allowed).to.equal(false);
      expect(code).to.equal(Unverified);
    });
  });

  describe("scope constants", function () {
    it("matches Base's B20Constants values", async function () {
      const { gate } = await loadFixture(deployFixture);
      expect(await gate.TRANSFER_SENDER_POLICY()).to.equal(SENDER_SCOPE);
      expect(await gate.TRANSFER_RECEIVER_POLICY()).to.equal(RECEIVER_SCOPE);
      expect(await gate.TRANSFER_EXECUTOR_POLICY()).to.equal(EXECUTOR_SCOPE);
      expect(await gate.TRANSFER_PAUSE_FEATURE()).to.equal(0);
    });
  });
});
