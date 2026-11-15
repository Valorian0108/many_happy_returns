// Claim modal QA: open the inbox in preview, walk through the first live
// Claim key into the room, and shoot it at desktop and phone widths. The
// room must open in preview with the Open it key greyed out.
//
// Run from the repo root:
//   NODE_PATH=frontend/node_modules;<npx playwright cache> node 02-ui/modal-check.js
const { chromium } = require("playwright");

const A0 = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto("http://localhost:3000/inbox?as=" + A0, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(5000); // first poll seeds the waiting list

  const key = page.getByRole("button", { name: "Claim", exact: true }).first();
  await key.click();
  await page.waitForSelector(".modal-card", { timeout: 10000 });
  await page.waitForTimeout(600); // let the one-shot entrance settle
  await page.screenshot({ path: "02-ui/shots/claim-modal-desktop.png" });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: "02-ui/shots/claim-modal-mobile.png" });

  await browser.close();
  console.log("modal shots done");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
