const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
  await p.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html");
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => { document.querySelector(".p-mark").style.zIndex = "5"; document.querySelector(".p-mark").style.outline = "2px solid red"; });
  await p.waitForTimeout(200);
  const m = await p.locator(".p-mark").boundingBox();
  await p.screenshot({ path: "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out/crop-mark4.png", clip: { x: m.x - 30, y: m.y - 30, width: m.width + 60, height: m.height + 60 } });
  await b.close();
})();
