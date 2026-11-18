// Shoots the counter's envelope still life for the art pass, at two desktop
// widths plus the widths where it must hide so the headline never crowds it.
// Checks the note is one line, the note clears the headline, the coin rests on
// the teal strip, and nothing collides with the key.
const { chromium } = require("playwright");
const path = require("path");

const BASE = "http://localhost:3000";
const OUT = "C:/Users/USER/ife/stocksmaxxing-build/02-ui/shots";

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  for (const width of [1400, 1360, 1280, 1200, 1170, 1150]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
    page.on("console", (m) => { if (m.type() === "error") errors.push(width + " console: " + m.text()); });
    page.on("pageerror", (e) => errors.push(width + " pageerror: " + e.message));
    await page.goto(BASE + "/", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(3000);
    const info = await page.evaluate(() => {
      const pick = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return {
          l: Math.round(b.left), t: Math.round(b.top),
          r: Math.round(b.right), b: Math.round(b.bottom),
          w: Math.round(b.width), h: Math.round(b.height),
        };
      };
      const hit = (a, c) =>
        a && c ? a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b : null;
      const h1 = pick(".home-counter h1");
      const key = pick(".home-key");
      const still = pick(".hero-still");
      const card = pick(".home-counter");
      const note = pick(".hero-note");
      const coin = pick(".hero-token");
      const env = pick(".hero-env");
      const sill = pick(".home-sill");
      const body = pick(".home-counter-body");
      const label03 = pick(".home-step:nth-child(3) b");
      const noteEl = document.querySelector(".hero-note");
      const h1El = document.querySelector(".home-counter h1");
      let noteLineCount = null;
      let noteTextTop = null;
      if (noteEl) {
        const range = document.createRange();
        range.selectNodeContents(noteEl);
        const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
        noteLineCount = rects.length;
        noteTextTop = rects.length ? Math.round(Math.min(...rects.map((r) => r.top))) : null;
      }
      return {
        shown: still ? getComputedStyle(document.querySelector(".hero-still")).display : "absent",
        card,
        h1,
        key,
        still,
        note,
        noteText: noteEl ? noteEl.textContent : null,
        noteOverflow: noteEl ? noteEl.scrollWidth - noteEl.clientWidth : null,
        noteLineCount,
        noteTextTop,
        noteClearH1: noteTextTop !== null && h1 ? noteTextTop - h1.b : null,
        h1Lines: h1El
          ? Math.round(h1El.getBoundingClientRect().height / parseFloat(getComputedStyle(h1El).lineHeight))
          : null,
        stillIntoStrip: still && sill ? still.b - sill.t : null,
        coinIntoStrip: coin && sill ? coin.b - sill.t : null,
        coinOverBody: coin && body ? coin.b - body.b : null,
        label03Top: label03 ? label03.t : null,
        shadowGap03: label03 && still ? label03.t - (still.b + 6) : null,
        coinGap03: label03 && coin ? label03.t - coin.b : null,
        rightAirShadow: still && still.w > 0 ? Math.round(card.r - (still.r + 6)) : null,
        rightAirEdge: still && still.w > 0 ? Math.round(card.r - still.r) : null,
        artRightGap: still && still.w > 0 ? Math.round(document.querySelector(".home-counter-body").getBoundingClientRect().right - still.r) : null,
        envHitsKey: hit(env, key),
        coinHitsKey: hit(coin, key),
        scrollX: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    console.log(width, JSON.stringify(info));
    if ([1400, 1280, 1200].includes(width)) {
      await page.locator(".home-counter").screenshot({
        path: path.join(OUT, `hero-envelope-final-${width}.png`),
      });
      await page.screenshot({
        path: path.join(OUT, `hero-corner-${width}.png`),
        clip: {
          x: info.card.r - 330,
          y: info.card.b - 240,
          width: 330,
          height: 240,
        },
      });
    }
    if (width === 1280) {
      await page.screenshot({ path: path.join(OUT, "home-envelope-final.png"), fullPage: true });
    }
    await page.close();
  }

  await browser.close();
  console.log("errors:", errors.length ? errors.join(" | ") : "none");
})();
