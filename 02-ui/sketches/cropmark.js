const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
  await p.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const m = document.querySelector(".p-mark").getBoundingClientRect();
    const c = document.querySelector(".postcard").getBoundingClientRect();
    const w = document.querySelector(".wrap").getBoundingClientRect();
    return { mark: { x: m.x, y: m.y, w: m.width, h: m.height }, card: { x: c.x, y: c.y, w: c.width, h: c.height }, wrapRight: w.right, markOverflow: m.right - c.right };
  });
  console.log(r);
  const m = r.mark;
  await p.screenshot({ path: "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out/crop-mark.png", clip: { x: m.x - 26, y: m.y - 26, width: m.w + 52, height: m.h + 52 } });
  await b.close();
})();
