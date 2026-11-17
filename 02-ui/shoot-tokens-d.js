// Shoots the style D coin preview so the look can be judged in the frame.
const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 2 });
  await page.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/tokens-d-preview.html");
  await page.waitForTimeout(800);
  await page.screenshot({
    path: path.join("C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots", "tokens-d-preview.png"),
    fullPage: true,
  });
  await browser.close();
  console.log("shot done");
})();
