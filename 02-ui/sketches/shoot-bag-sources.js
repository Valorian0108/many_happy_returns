const { chromium } = require("playwright");
const path = require("path");
const FILE = "file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/bag-sources.html";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1120, height: 1000 }, deviceScaleFactor: 1.5 });
  const failed = [];
  page.on("requestfailed", (r) => failed.push(r.url()));
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  const box = await page.evaluate(() => {
    const s = document.querySelector(".stage").getBoundingClientRect();
    return { x: s.x, y: s.y, w: s.width, h: s.height };
  });
  const cards = await page.evaluate(() => [...document.querySelectorAll(".bagcard")].map((el) => ({
    w: Math.round(el.getBoundingClientRect().width),
    h: Math.round(el.getBoundingClientRect().height),
    over: el.scrollHeight - el.clientHeight,
  })));
  console.log("cards", cards);
  const imgs = await page.evaluate(() => [...document.images].map((i) => ({
    src: i.getAttribute("src"),
    ok: i.complete && i.naturalWidth > 0,
  })));
  console.log("images", imgs);
  await page.screenshot({ path: path.join(OUT, "bag-sources.png"), clip: { x: box.x - 16, y: box.y - 16, width: box.w + 32, height: box.h + 32 } });
  console.log("shot", box, "failed", failed.length ? failed : "none");
  await browser.close();
})();
