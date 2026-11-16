const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

// TestFaucet, decision 36. The drip box is deliberately dumb: fixed pile,
// fixed cooldown per wallet per token, shop refills by plain transfer, shop
// recovers. These tests pin exactly that surface and nothing more.

const UNITS = 100000000n; // 1 share at 8 decimals
const DRIP = 2n * UNITS; // the fixed pile: 2 shares of each token
const DAY = 86400n;
const SYMBOLS = ["NVDAc", "MSTRc", "AAPLc", "TSLAc", "CRWVc"];

describe("TestFaucet", function () {
  async function deployFixture() {
    const [shop, stranger, other] = await ethers.getSigners();

    const Mock = await ethers.getContractFactory("MockPolicyRegistry");
    const registry = await Mock.deploy();

    const Token = await ethers.getContractFactory("TestStockToken");
    const tokens = [];
    for (const symbol of SYMBOLS) {
      const t = await Token.deploy(`Test ${symbol}`, symbol, await registry.getAddress());
      tokens.push(t);
    }
    const tokenAddrs = await Promise.all(tokens.map((t) => t.getAddress()));

    const Faucet = await ethers.getContractFactory("TestFaucet");
    const faucet = await Faucet.deploy(shop.address, tokenAddrs, DRIP, DAY);
    const faucetAddr = await faucet.getAddress();

    // Refill the box the only way it can be refilled: plain transfers in.
    for (const t of tokens) {
      await t.mint(shop.address, 100n * UNITS);
      await t.transfer(faucetAddr, 100n * UNITS);
    }

    return { shop, stranger, other, registry, tokens, tokenAddrs, faucet, faucetAddr };
  }

  describe("construction", function () {
    it("stores shop, pile, cooldown and the five tokens", async function () {
      const { faucet, shop, tokenAddrs } = await loadFixture(deployFixture);
      expect(await faucet.shop()).to.equal(shop.address);
      expect(await faucet.dripAmount()).to.equal(DRIP);
      expect(await faucet.cooldown()).to.equal(DAY);
      for (let i = 0; i < 5; i++) {
        expect(await faucet.tokens(i)).to.equal(tokenAddrs[i]);
        expect(await faucet.listed(tokenAddrs[i])).to.equal(true);
      }
    });

    it("refuses a zero shop, a zero token and a duplicate token", async function () {
      const { registry, tokenAddrs, shop } = await loadFixture(deployFixture);
      const regAddr = await registry.getAddress();
      const Token = await ethers.getContractFactory("TestStockToken");
      const extra = await Token.deploy("Test Extra", "EXTRAc", regAddr);
      const Faucet = await ethers.getContractFactory("TestFaucet");

      await expect(
        Faucet.deploy(ethers.ZeroAddress, tokenAddrs, DRIP, DAY)
      ).to.be.revertedWithCustomError(Faucet, "ZeroAddress");

      const withZero = [ethers.ZeroAddress, ...tokenAddrs.slice(1)];
      await expect(
        Faucet.deploy(shop.address, withZero, DRIP, DAY)
      ).to.be.revertedWithCustomError(Faucet, "ZeroAddress");

      const withDup = [tokenAddrs[0], tokenAddrs[0], ...tokenAddrs.slice(2)];
      await expect(
        Faucet.deploy(shop.address, withDup, DRIP, DAY)
      ).to.be.revertedWithCustomError(Faucet, "DuplicateToken");
      expect(extra.target).to.not.equal(ethers.ZeroAddress);
    });
  });

  describe("dripAll", function () {
    it("fills an empty bag with one pile of every token", async function () {
      const { faucet, stranger, tokens } = await loadFixture(deployFixture);
      await expect(faucet.connect(stranger).dripAll()).to.emit(faucet, "Dripped");
      for (const t of tokens) {
        expect(await t.balanceOf(stranger.address)).to.equal(DRIP);
      }
    });

    it("refuses a second dripAll inside the cooldown, naming the ready time", async function () {
      const { faucet, stranger } = await loadFixture(deployFixture);
      await faucet.connect(stranger).dripAll();
      const now = await time.latest();
      await expect(faucet.connect(stranger).dripAll())
        .to.be.revertedWithCustomError(faucet, "NotReady")
        .withArgs(now + Number(DAY));
    });

    it("opens again once the cooldown has passed", async function () {
      const { faucet, stranger, tokens } = await loadFixture(deployFixture);
      await faucet.connect(stranger).dripAll();
      await time.increase(DAY);
      await faucet.connect(stranger).dripAll();
      for (const t of tokens) {
        expect(await t.balanceOf(stranger.address)).to.equal(2n * DRIP);
      }
    });

    it("reverts the whole batch when one token is still cooling", async function () {
      const { faucet, stranger, tokenAddrs } = await loadFixture(deployFixture);
      await faucet.connect(stranger).drip(tokenAddrs[0]);
      await expect(faucet.connect(stranger).dripAll()).to.be.revertedWithCustomError(
        faucet,
        "NotReady"
      );
    });

    it("fails closed when the box is empty for a token", async function () {
      const { faucet, stranger, shop, tokens, faucetAddr } = await loadFixture(deployFixture);
      // Drain token 4 back out, leaving the box empty for it only.
      const bal = await tokens[4].balanceOf(faucetAddr);
      await faucet.connect(shop).recover(await tokens[4].getAddress(), bal);
      await expect(faucet.connect(stranger).dripAll()).to.be.revertedWithCustomError(
        tokens[4],
        "ERC20InsufficientBalance"
      );
    });
  });

  describe("drip", function () {
    it("gives one pile of one token and cools only that token", async function () {
      const { faucet, stranger, tokens, tokenAddrs } = await loadFixture(deployFixture);
      await faucet.connect(stranger).drip(tokenAddrs[1]);
      expect(await tokens[1].balanceOf(stranger.address)).to.equal(DRIP);
      expect(await tokens[0].balanceOf(stranger.address)).to.equal(0n);
      // The other tokens are still open for this wallet.
      await faucet.connect(stranger).drip(tokenAddrs[0]);
      expect(await tokens[0].balanceOf(stranger.address)).to.equal(DRIP);
    });

    it("refuses an unlisted token", async function () {
      const { faucet, stranger, registry } = await loadFixture(deployFixture);
      const Token = await ethers.getContractFactory("TestStockToken");
      const extra = await Token.deploy("Test Extra", "EXTRAc", await registry.getAddress());
      await expect(
        faucet.connect(stranger).drip(await extra.getAddress())
      ).to.be.revertedWithCustomError(faucet, "UnknownToken");
    });

    it("keeps wallets independent: one stranger's drip does not cool another", async function () {
      const { faucet, stranger, other, tokens } = await loadFixture(deployFixture);
      await faucet.connect(stranger).dripAll();
      await faucet.connect(other).dripAll();
      expect(await tokens[0].balanceOf(other.address)).to.equal(DRIP);
    });
  });

  describe("canDrip", function () {
    it("reads open before, closed during, open after", async function () {
      const { faucet, stranger, tokenAddrs } = await loadFixture(deployFixture);
      let [allowed] = await faucet.canDrip(stranger.address, tokenAddrs[0]);
      expect(allowed).to.equal(true);
      await faucet.connect(stranger).drip(tokenAddrs[0]);
      let closed;
      [allowed, closed] = await faucet.canDrip(stranger.address, tokenAddrs[0]);
      expect(allowed).to.equal(false);
      expect(closed).to.be.greaterThan(BigInt(await time.latest()));
      await time.increase(DAY);
      [allowed] = await faucet.canDrip(stranger.address, tokenAddrs[0]);
      expect(allowed).to.equal(true);
    });

    it("reads false with readyAt zero for an unlisted token", async function () {
      const { faucet, stranger, registry } = await loadFixture(deployFixture);
      const Token = await ethers.getContractFactory("TestStockToken");
      const extra = await Token.deploy("Test Extra", "EXTRAc", await registry.getAddress());
      const [allowed, readyAt] = await faucet.canDrip(
        stranger.address,
        await extra.getAddress()
      );
      expect(allowed).to.equal(false);
      expect(readyAt).to.equal(0n);
    });
  });

  describe("recover", function () {
    it("lets the shop take tokens back", async function () {
      const { faucet, shop, tokens, faucetAddr } = await loadFixture(deployFixture);
      const addr = await tokens[2].getAddress();
      const before = await tokens[2].balanceOf(shop.address);
      await expect(faucet.connect(shop).recover(addr, 10n * UNITS))
        .to.emit(faucet, "Recovered")
        .withArgs(addr, 10n * UNITS);
      expect(await tokens[2].balanceOf(shop.address)).to.equal(before + 10n * UNITS);
      expect(await tokens[2].balanceOf(faucetAddr)).to.equal(90n * UNITS);
    });

    it("refuses anyone else and refuses zero", async function () {
      const { faucet, stranger, tokenAddrs } = await loadFixture(deployFixture);
      await expect(
        faucet.connect(stranger).recover(tokenAddrs[0], DRIP)
      ).to.be.revertedWithCustomError(faucet, "NotShop");
      await expect(
        faucet.connect(stranger).recover(tokenAddrs[0], 0n)
      ).to.be.revertedWithCustomError(faucet, "NotShop");
    });
  });
});
