// Shoots the live Home on the dev server, desktop and phone widths.
const { chromium } = require("playwright");
const path = require("path");

const BASE = process.env.HOME_URL || "http://localhost:3000/?as=0xA0fc3a45b436B3a370c1cA75D91D95C4895B7329";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots";

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5 });
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  await page.goto(BASE, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height) };
    };
    return {
      counter: r(".home-counter"),
      rail: r(".home-rail"),
      bag: r(".home-bag"),
      bagImg: (() => {
        const i = document.querySelector(".home-bag-btn img");
        return i ? { ok: i.complete && i.naturalWidth > 0, w: Math.round(i.getBoundingClientRect().width) } : null;
      })(),
      coins: [...document.querySelectorAll(".home-coin")].map((c) => Math.round(c.getBoundingClientRect().width)),
      syms: [...document.querySelectorAll(".home-sym")].map((s) => s.textContent),
      amts: [...document.querySelectorAll(".home-amt")].map((s) => s.textContent),
      bagLine: document.querySelector(".home-bag-line")?.textContent,
      navX: [...document.querySelectorAll(".home-nav a")].map((a) => {
        const b = a.getBoundingClientRect();
        return [Math.round(b.left), Math.round(b.right)];
      }),
      walletX: (() => {
        const el = document.querySelector(".home-wallet, .home-connect");
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return [Math.round(b.left), Math.round(b.right)];
      })(),
      postmark: document.querySelector(".home-postmark")?.textContent,
      banner: document.querySelector(".home-banner-yo")?.textContent || null,
      scrollX: document.documentElement.scrollWidth > window.innerWidth,
      pageH: document.body.scrollHeight,
    };
  });
  console.log("desktop", JSON.stringify(info, null, 1));
  await page.screenshot({ path: path.join(OUT, "home-live-desktop.png"), fullPage: true });

  const mob = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  mob.on("console", (m) => { if (m.type() === "error") errors.push("mob console: " + m.text()); });
  mob.on("pageerror", (e) => errors.push("mob pageerror: " + e.message));
  await mob.goto(BASE, { waitUntil: "load" });
  await mob.evaluate(() => document.fonts.ready);
  await mob.waitForTimeout(4000);
  const mobInfo = await mob.evaluate(() => ({
    scrollX: document.documentElement.scrollWidth > window.innerWidth,
    scrollW: document.documentElement.scrollWidth,
  }));
  console.log("mobile", JSON.stringify(mobInfo));
  await mob.screenshot({ path: path.join(OUT, "home-live-mobile.png"), fullPage: true });
  await mob.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await mob.waitForTimeout(600);
  await mob.screenshot({ path: path.join(OUT, "home-live-mobile-bottom.png") });

  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
})();
