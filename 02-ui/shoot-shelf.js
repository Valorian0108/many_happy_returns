// Shoots the shelf with the ticker faces at desktop and phone, and checks the
// five-character tickers fit inside the coin's dashed ring.
const { chromium } = require("playwright");
const path = require("path");

const FRIEND = "0xA0fc3a45b436B3a370c1cA75D91D95C4895B7329";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots";

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  for (const [name, width, height] of [["desktop", 1280, 900], ["mobile", 375, 812]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    page.on("console", (m) => { if (m.type() === "error") errors.push(name + " console: " + m.text()); });
    page.on("pageerror", (e) => errors.push(name + " pageerror: " + e.message));
    await page.goto(`http://localhost:3000/?as=${FRIEND}`, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(3500);
    const info = await page.evaluate(() => {
      const tickers = [...document.querySelectorAll(".home-ticker")].map((el) => {
        const b = el.getBoundingClientRect();
        return {
          text: el.textContent,
          w: Math.round(b.width),
          fontSize: getComputedStyle(el).fontSize,
          overflow: el.scrollWidth - el.clientWidth,
        };
      });
      const coins = [...document.querySelectorAll(".home-coin")].map((el) => {
        const b = el.getBoundingClientRect();
        return [Math.round(b.width), Math.round(b.height)];
      });
      const shelf = document.querySelector(".home-shelf")?.getBoundingClientRect();
      return {
        tickers,
        coins,
        shelf: shelf ? [Math.round(shelf.left), Math.round(shelf.top), Math.round(shelf.width)] : null,
        scrollX: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    console.log(name, JSON.stringify(info));
    await page.locator(".home-shelf").screenshot({ path: path.join(OUT, `shelf-tickers-${name}.png`) });
    await page.close();
  }

  await browser.close();
  console.log("errors:", errors.length ? errors.join(" | ") : "none");
})();
