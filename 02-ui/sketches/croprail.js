const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 3 });
  await p.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  await p.locator(".rail").screenshot({ path: "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out/crop-rail.png", padding: 20 });
  await b.close();
})();
