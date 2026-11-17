const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
  await p.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html");
  await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(() => {
    const w = document.querySelector(".ticket-wrap");
    const cs = getComputedStyle(w);
    const rect = w.getBoundingClientRect();
    return { boxShadow: cs.boxShadow, overflow: cs.overflow, rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height }, parentOverflow: getComputedStyle(w.parentElement).overflow };
  });
  console.log(r);
  await p.evaluate(() => { const w = document.querySelector(".ticket-wrap"); w.style.background = "rgba(255,0,0,.25)"; });
  await p.waitForTimeout(200);
  const m = await p.locator(".ticket-wrap").boundingBox();
  await p.screenshot({ path: "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out/crop-shadowtest.png", clip: { x: m.x - 10, y: m.y - 10, width: m.width + 30, height: m.height + 30 } });
  await b.close();
})();
