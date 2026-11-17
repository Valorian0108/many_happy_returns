// Shoots the dressed C frame after the Home batch, both bag states, and reports the geometry.
const { chromium } = require("playwright");
const path = require("path");

const FILE = "file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 1100 }, deviceScaleFactor: 1.5 });
  const failed = [];
  page.on("requestfailed", (r) => failed.push(r.url()));
  page.on("console", (m) => { if (m.type() === "error") failed.push("console: " + m.text()); });
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);

  const report = await page.evaluate(() => {
    const frame = document.querySelector(".frame");
    const wrap = document.querySelector(".wrap");
    const box = frame.getBoundingClientRect();
    const kids = [...wrap.children].map((el) => {
      const b = el.getBoundingClientRect();
      return {
        cls: (el.className || el.tagName).toString().slice(0, 18),
        top: Math.round(b.top - box.top),
        h: Math.round(b.height),
        bottom: Math.round(b.bottom - box.top),
      };
    });
    const grid = document.querySelector(".grid").getBoundingClientRect();
    const counter = document.querySelector(".counter").getBoundingClientRect();
    const rail = document.querySelector(".rail").getBoundingClientRect();
    const overflow = [".ticket", ".postcard", ".bagcard", ".counter-body"].map((sel) => {
      const el = document.querySelector(sel);
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const contentBottom = r.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom);
      let deepest = r.top;
      for (const kid of el.children) {
        if (getComputedStyle(kid).position === "absolute") continue;
        deepest = Math.max(deepest, kid.getBoundingClientRect().bottom);
      }
      return { sel, h: Math.round(r.height), over: Math.max(0, Math.round(deepest - contentBottom)) };
    });
    const bag = document.querySelector(".bagcard").getBoundingClientRect();
    const bagimg = document.querySelector(".bag img");
    const coins = [...document.querySelectorAll(".coin")].map((c) => Math.round(c.getBoundingClientRect().width));
    const h1 = document.querySelector(".counter h1");
    const shelf = document.querySelector(".shelf").getBoundingClientRect();
    const floor = document.querySelector(".floor").getBoundingClientRect();
    return {
      frameH: Math.round(box.height),
      wrapH: Math.round(wrap.getBoundingClientRect().height),
      flow: kids,
      counter: { w: Math.round(counter.width), h: Math.round(counter.height) },
      rail: { w: Math.round(rail.width), h: Math.round(rail.height) },
      bagcard: { w: Math.round(bag.width), h: Math.round(bag.height) },
      bagImage: { w: bagimg.naturalWidth, h: bagimg.naturalHeight, shown: Math.round(bagimg.getBoundingClientRect().width) },
      coins,
      heroLines: Math.round(h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight)),
      overflow,
      shelfToFloor: Math.round(floor.top - shelf.bottom),
      fleetH: Math.round(grid.height),
      pageScrollX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });

  console.log("frame", report.frameH, "counter", report.counter, "rail", report.rail);
  console.log("card", report.bagcard, "bag", report.bagImage, "coins", report.coins, "hero lines", report.heroLines);
  console.log("banner to shelf, extra", report.fleetH, "shelf to floor", report.shelfToFloor);
  console.table(report.flow);
  console.table(report.overflow);

  await page.locator(".frame").screenshot({ path: path.join(OUT, "dressed-c.png") });

  await page.locator(".bag").click();
  await page.waitForTimeout(250);
  const twice = await page.evaluate(() => ({
    state: document.querySelector(".bagcard").dataset.state,
    line: document.querySelector(".bag-line").textContent,
    over: document.querySelector(".bagcard").scrollHeight - document.querySelector(".bagcard").clientHeight,
  }));
  console.log("second click", twice);
  await page.locator(".frame").screenshot({ path: path.join(OUT, "dressed-c-twice.png") });

  console.log("failed:", failed.length ? failed : "none");
  await browser.close();
})();
