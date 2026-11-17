// Static sketch shooter. Renders the four layout frames from the local HTML
// file and saves each one as a PNG. No app code, no chain, no dev server.
const { chromium } = require("playwright");
const path = require("path");

const FILE = "file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-sketches.html";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/out";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1360, height: 1000 },
    deviceScaleFactor: 1.5,
  });
  const failed = [];
  page.on("requestfailed", (r) => failed.push(r.url()));
  page.on("console", (m) => {
    if (m.type() === "error") failed.push("console: " + m.text());
  });
  await page.goto(FILE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  for (const id of ["shot-a", "shot-b", "shot-c", "shot-d"]) {
    const el = await page.$("#" + id);
    if (!el) throw new Error("missing " + id);
    await el.screenshot({ path: path.join(OUT, id + ".png") });
    const box = await el.boundingBox();
    console.log(id, Math.round(box.width) + "x" + Math.round(box.height));
  }
  console.log("failed:", failed.length ? failed : "none");
  await browser.close();
})();
