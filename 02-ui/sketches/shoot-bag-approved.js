const { chromium } = require("playwright");
const path = require("path");
const FILE = "file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/bag-approved.html";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 1.5 });
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const box = await page.evaluate(() => {
    const s = document.querySelector(".stage").getBoundingClientRect();
    return { x: s.x, y: s.y, w: s.width, h: s.height };
  });
  const imgs = await page.evaluate(() => [...document.images].map((i) => ({ w: i.naturalWidth, ok: i.complete && i.naturalWidth > 0 })));
  console.log("images", imgs);
  await page.screenshot({ path: path.join(OUT, "bag-approved.png"), clip: { x: box.x - 12, y: box.y - 12, width: box.w + 24, height: box.h + 40 } });
  console.log("shot", box);
  await browser.close();
})();
