// Crops the dressed C parts at 2x so I can see shape faults clearly.
const { chromium } = require("playwright");
const path = require("path");

const FILE = "file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);

  const parts = [
    [".counter", "crop-counter.png"],
    [".ticket-wrap", "crop-ticket.png"],
    [".postcard", "crop-postcard.png"],
    [".tag-wrap", "crop-tag.png"],
    [".shelf", "crop-shelf.png"],
  ];
  for (const [sel, name] of parts) {
    await page.locator(sel).screenshot({ path: path.join(OUT, name), padding: 18 });
    console.log("wrote", name);
  }

  const geo = await page.evaluate(() => {
    const g = (sel) => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    };
    const coin = g(".coin");
    const plank = g(".plank");
    const counter = g(".counter");
    const kicker = g(".kicker");
    const h1 = g(".counter h1");
    const key = g(".counter-body .key");
    const sill = g(".sill");
    return { coin, plank, coinGap: plank.top - coin.bottom, counter, kicker, h1, key, sill };
  });
  console.log(JSON.stringify(geo, null, 1));
  await browser.close();
})();
