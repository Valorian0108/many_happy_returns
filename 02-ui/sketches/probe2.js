const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 2 });
  await p.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html");
  await p.evaluate(() => document.fonts.ready);
  const info = await p.evaluate(() => {
    const el = document.querySelector(".postcard");
    const cs = getComputedStyle(el);
    const chain = [];
    let n = el;
    while (n && n !== document.documentElement) {
      const s = getComputedStyle(n);
      chain.push({ tag: n.tagName, cls: n.className, overflow: s.overflow, contain: s.contain, clipPath: s.clipPath, transform: s.transform, filter: s.filter });
      n = n.parentElement;
    }
    const mark = document.querySelector(".p-mark");
    const mcs = getComputedStyle(mark);
    return { overflow: cs.overflow, borderRadius: cs.borderRadius, chain, mark: { z: mcs.zIndex, position: mcs.position, transform: mcs.transform, clipPath: mcs.clipPath, overflow: mcs.overflow } };
  });
  console.log(JSON.stringify(info, null, 1));
  await p.evaluate(() => { document.querySelector(".p-mark").style.outline = "6px solid red"; });
  await p.waitForTimeout(200);
  const m = await p.locator(".p-mark").boundingBox();
  await p.screenshot({ path: "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out/crop-mark2.png", clip: { x: m.x - 30, y: m.y - 30, width: m.width + 60, height: m.height + 60 } });
  await b.close();
})();
