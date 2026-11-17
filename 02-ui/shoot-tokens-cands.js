// Shoots the cloud candidate contact sheet so the pick happens by eye.
const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 500 }, deviceScaleFactor: 2 });
  await page.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/tokens-cloud-cands.html");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.join("C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots", "tokens-cloud-cands.png"),
    fullPage: true,
  });
  await browser.close();
  console.log("shot done");
})();
