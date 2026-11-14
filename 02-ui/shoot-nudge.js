// QA helper: captures the medallion nudge mid-animation so the motion can be
// inspected in a still image. Rest shot, then a shot about a third of the way
// into the 380ms keyframe while the third tile is hovered.
// Run with NODE_PATH pointed at a playwright install:
//   $env:NODE_PATH="<...>\node_modules"; node 02-ui/shoot-nudge.js
const { chromium } = require("playwright");

const URL =
  "http://localhost:3000/?as=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const CLIP = { x: 140, y: 300, width: 1000, height: 300 };
const OUT = "C:\\Users\\USER\\ife\\stocksmaxxing-build\\02-ui\\shots\\";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(URL);
  await page.waitForTimeout(6000);
  await page.screenshot({ path: OUT + "medal-rest.png", clip: CLIP });
  await page.hover(".tile:nth-child(3)");
  await page.waitForTimeout(115);
  await page.screenshot({ path: OUT + "medal-nudge.png", clip: CLIP });
  await browser.close();
  console.log("captured rest and nudge");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
