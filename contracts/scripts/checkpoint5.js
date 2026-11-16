// Checkpoint 5: the local end-to-end story pass. Each beat moves the local
// chain one step through the whole gift story so the UI can be photographed
// at every beat. This is a development tool, not part of the product and not
// a demo script. It never touches Sepolia.
//
// Run against a running, seeded node:
//   $env:CP5_BEAT="send"; npx hardhat run scripts/checkpoint5.js --network localhost
//
// Beats, in order: send, claim, refuse, refundRefused, cancel, expire,
// refundExpired. The clock beat is a helper: it prints the chain's current
// timestamp so a shot browser can move its own clock to the chain's date.
// Gift ids 6, 7 and 8 are the gifts the send and refuse beats create on top
// of the five the seed made.

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

const SHARE = 100000000n; // 1 share at 8 decimals
const DAY = 86400;

function envAddresses() {
  const raw = fs.readFileSync(
    path.join(__dirname, "..", "..", "frontend", ".env.local"),
    "utf8"
  );
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([^=]+)=(.*)$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

async function main() {
  const network = require("hardhat").network.name;
  if (network !== "localhost") {
    throw new Error(
      `checkpoint5.js needs a persistent node: run it with --network localhost, got "${network}".`
    );
  }
  const beat = process.env.CP5_BEAT || "";

  const [a0, , a2, , , a5] = await ethers.getSigners();
  const env = envAddresses();
  const escrow = await ethers.getContractAt(
    "GiftEscrow",
    env.NEXT_PUBLIC_GIFT_ESCROW_ADDRESS
  );
  const NVDA = await ethers.getContractAt(
    "TestStockToken",
    env.NEXT_PUBLIC_TOKEN_NVDA
  );
  const AAPL = await ethers.getContractAt(
    "TestStockToken",
    env.NEXT_PUBLIC_TOKEN_AAPL
  );
  const CRWV = await ethers.getContractAt(
    "TestStockToken",
    env.NEXT_PUBLIC_TOKEN_CRWV
  );

  const now = (await ethers.provider.getBlock("latest")).timestamp;
  const far = now + 30 * DAY;

  if (beat === "clock") {
    const ts = (await ethers.provider.getBlock("latest")).timestamp;
    console.log("chain timestamp:", ts, "as ms:", ts * 1000);
  } else if (beat === "who") {
    const signers = await ethers.getSigners();
    signers.slice(0, 6).forEach((s, i) => console.log(`a${i}:`, s.address));
  } else if (beat === "send") {
    // id6: claimable straight away, a2 opens it in the next beat.
    await AAPL.connect(a0).approve(await escrow.getAddress(), SHARE * 3n);
    await escrow
      .connect(a0)
      .createGift(
        a2.address,
        await AAPL.getAddress(),
        SHARE * 3n,
        0,
        far,
        "Checkpoint five says hello."
      );
    // id7: locked three days, so the cancel window is open for beat cancel.
    await NVDA.connect(a0).approve(await escrow.getAddress(), SHARE * 2n);
    await escrow
      .connect(a0)
      .createGift(
        a5.address,
        await NVDA.getAddress(),
        SHARE * 2n,
        now + 3 * DAY,
        far,
        "Do not open yet."
      );
    console.log("beat send: gifts 6 and 7 created");
  } else if (beat === "claim") {
    await escrow.connect(a2).claimGift(6n);
    console.log("beat claim: gift 6 claimed by a2");
  } else if (beat === "refuse") {
    // An early claim only reverts, it refuses nothing. A refusal on the chain
    // comes from the blocklist: gift the blocked address something claimable
    // and let them try. Gift 8, CRWVc, a0 to a4, who the seed blocked.
    const a4 = (await ethers.getSigners())[4];
    await CRWV.connect(a0).approve(await escrow.getAddress(), SHARE * 1n);
    await escrow
      .connect(a0)
      .createGift(
        a4.address,
        await CRWV.getAddress(),
        SHARE * 1n,
        0,
        far,
        "To someone on the list."
      );
    await escrow.connect(a4).claimGift(8n);
    console.log("beat refuse: gift 8 refused, a4 is", a4.address);
  } else if (beat === "refundRefused") {
    await escrow.connect(a0).refundGift(8n);
    console.log("beat refundRefused: gift 8 refunded to its sender a0");
  } else if (beat === "cancel") {
    await escrow.connect(a0).cancelGift(7n);
    console.log("beat cancel: gift 7 cancelled before its unlock");
  } else if (beat === "expire") {
    await ethers.provider.send("evm_increaseTime", [31 * DAY]);
    await ethers.provider.send("evm_mine", []);
    console.log("beat expire: chain clock moved 31 days, gift 2 now expired");
  } else if (beat === "refundExpired") {
    await escrow.connect(a0).refundGift(2n);
    console.log("beat refundExpired: gift 2 refunded to its sender a0");
  } else {
    throw new Error(`unknown beat "${beat}"`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
