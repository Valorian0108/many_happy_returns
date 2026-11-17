// Shoots the cloud A/B pick sheet so the weaker cloud can be replaced by eye.
const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 420 }, deviceScaleFactor: 2 });
  await page.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/tokens-cloud-pick.html");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.join("C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots", "tokens-cloud-pick.png"),
    fullPage: true,
  });
  await browser.close();
  console.log("shot done");
})();
