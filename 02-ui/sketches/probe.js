const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 1100 } });
  await p.goto("file:///C:/Users/USER/ife/stocksmaxxing-build/02-ui/sketches/home-c-dressed.html");
  await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(() => {
    const t = document.querySelector(".ticket").getBoundingClientRect();
    const s = document.querySelector(".t-stub");
    const sb = s.getBoundingClientRect();
    const st = getComputedStyle(s);
    return { ticketH: t.height, stubTop: sb.top - t.top, borderTop: parseFloat(st.borderTopWidth), stubH: sb.height, ticketW: t.width };
  });
  console.log(r);
  await b.close();
})();
