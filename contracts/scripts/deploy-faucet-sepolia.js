// Deploy TestFaucet to Base Sepolia and stock the box, decision 36.
// The box is stocked by minting fixture supply straight to the faucet: the
// five tokens are TestStockToken fixtures whose mint is deployer-only, and the
// shop is the deployer, so this is the same act as the original seed, not a
// new money path. The faucet itself mints nothing, ever.
//
//   node scripts/deploy-faucet-sepolia.js

require("dotenv").config();
const { ethers } = require("hardhat");
const fs = require("fs");

const STATE = JSON.parse(fs.readFileSync(".sepolia.json", "utf8"));

const DRIP = 200000000n; // 2 shares at 8 decimals, the fixed pile
const COOLDOWN = 86400n; // one day per wallet per token
const BOX = 4000000000n; // 40 shares of each token poured into the box

const MINT = [
  "function mint(address to, uint256 amount)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
];

async function main() {
  const provider = new ethers.JsonRpcProvider(
    process.env.SEPOLIA_RPC_URL || "https://sepolia.base.org"
  );
  const shop = new ethers.Wallet(process.env.SHOP_PRIVATE_KEY, provider);

  const tokens = [
    STATE.TOKEN_NVDA,
    STATE.TOKEN_MSTR,
    STATE.TOKEN_AAPL,
    STATE.TOKEN_TSLA,
    STATE.TOKEN_CRWV,
  ];
  if (tokens.some((t) => !t)) {
    console.error("missing token addresses in .sepolia.json");
    process.exit(1);
  }

  const Factory = await ethers.getContractFactory("TestFaucet", shop);
  const faucet = await Factory.deploy(shop.address, tokens, DRIP, COOLDOWN);
  await faucet.waitForDeployment();
  const faucetAddr = await faucet.getAddress();
  console.log("TestFaucet deployed at", faucetAddr);

  for (const t of tokens) {
    const token = new ethers.Contract(t, MINT, shop);
    const before = await token.totalSupply();
    const tx = await token.mint(faucetAddr, BOX);
    const r = await tx.wait();
    console.log(
      `stocked ${t.slice(0, 8)} with 40 shares, supply ${before / 100000000n} -> ${
        (before + BOX) / 100000000n
      }, tx ${r.hash}`
    );
  }

  const held = [];
  for (const t of tokens) {
    const token = new ethers.Contract(t, MINT, provider);
    held.push(Number((await token.balanceOf(faucetAddr)) / 100000000n));
  }
  console.log("box holds per token:", held.join(", "));

  STATE.TestFaucet = faucetAddr;
  fs.writeFileSync(".sepolia.json", JSON.stringify(STATE, null, 2) + "\n");
  console.log("recorded TestFaucet in .sepolia.json");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
