// Dumps per-child geometry for every frame so I can see where the height goes.
const { chromium } = require("playwright");
const FILE = "file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-sketches.html";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 1100 } });
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  for (const id of ["shot-a", "shot-b", "shot-c", "shot-d"]) {
    const data = await page.evaluate((id) => {
      const mock = document.getElementById(id);
      const frame = mock.querySelector(".frame, .device");
      const wrap = mock.querySelector(".wrap, .p-body");
      const box = frame.getBoundingClientRect();
      const kids = [...wrap.children].map((el) => {
        const b = el.getBoundingClientRect();
        return {
          cls: (el.className || el.tagName).toString().slice(0, 20),
          top: Math.round(b.top - box.top),
          h: Math.round(b.height),
          bottom: Math.round(b.bottom - box.top),
        };
      });
      return { frameH: Math.round(box.height), scroll: wrap.scrollHeight, client: wrap.clientHeight, kids };
    }, id);
    console.log("\n=== " + id + " frame " + data.frameH + " content " + data.scroll);
    console.table(data.kids);
  }
  await browser.close();
})();
