// Close-up QA helper: shoot the shelf grid and one tile on Home.
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(
    "http://localhost:3000/?as=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    { waitUntil: "networkidle" }
  );
  await page.waitForTimeout(4000);

  const stocks = page.locator(".stocks").first();
  await stocks.screenshot({ path: "02-ui/shots/shelf-closeup.png" });

  const tile = page.locator(".tile").first();
  await tile.screenshot({ path: "02-ui/shots/one-tile.png" });

  const row = page.locator(".gift").first();
  if (await row.count()) {
    await row.screenshot({ path: "02-ui/shots/one-gift-row.png" });
  }

  await browser.close();
  console.log("done");
})();
