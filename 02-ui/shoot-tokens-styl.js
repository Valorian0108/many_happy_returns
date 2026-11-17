// Shoots the stylized sample sheet: library shapes traced through the shop
// palette, so the look can be judged next to the bag reference.
const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 2 });
  await page.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/tokens-styl-preview.html");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.join("C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots", "tokens-styl-sample.png"),
    fullPage: true,
  });
  await browser.close();
  console.log("shot done");
})();
