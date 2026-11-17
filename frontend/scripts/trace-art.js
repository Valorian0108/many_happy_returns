// Phase 5 artwork pipeline, decision 37. The free image model paints a raster
// draft on white; this script centre-crops it (which drops the service
// watermark in the corner), posterizes it into flat shapes locked to the shop
// palette, and writes a crisp vector the badge frame can hold.
//
//   node scripts/trace-art.js <in.png> <out.svg> [cropPercent] [fitUnits]
//
// cropPercent is how much of the shorter side to keep, default 84. Lower it if
// a watermark or stray background survives the crop. fitUnits is how many of
// the 96 badge units the traced art should span: 72 for a character that sits
// inside my coin frame, 96 for a draft that already carries its own badge.

const Jimp = require("jimp");
const ImageTracer = require("imagetracerjs");
const fs = require("fs");

// The locked shop palette: the globals.css tokens plus the derived tones the
// badge frames use. White is first so the background lands on it and can be
// stripped after tracing. Nothing else is allowed in: the tracer snaps every
// pixel of any source art to one of these, and that snap is the whole
// stylization step. Note imagetracerjs reads a custom palette only from `pal`
// as rgba objects; a hex array under `palette` is silently ignored and the
// tracer falls back to sampling the source colours, which is the bug that let
// stock-site blues and limes survive an earlier run.
const PALETTE = [
  "#ffffff",
  "#fffaf3",
  "#e8dccb",
  "#fcd9b8",
  "#f0cfa9",
  "#ffd35c",
  "#ffb703",
  "#d97e0f",
  "#ff6700",
  "#e4572e",
  "#c9401f",
  "#0a6e68",
  "#12867e",
  "#7a5c4d",
  "#33221d",
];
const PAL_RGBA = PALETTE.map((hex) => ({
  r: parseInt(hex.slice(1, 3), 16),
  g: parseInt(hex.slice(3, 5), 16),
  b: parseInt(hex.slice(5, 7), 16),
  a: 255,
}));

async function main() {
  const [inPath, outPath, cropPct, fitUnits] = process.argv.slice(2);
  if (!inPath || !outPath) {
    console.error("usage: node scripts/trace-art.js <in.png> <out.svg> [cropPercent]");
    process.exit(1);
  }
  const img = await Jimp.read(inPath);

  // Library PNGs arrive with a transparent background. Flatten it to opaque
  // white first, or the tracer reads the empty alpha as its own colour and
  // holes appear inside the character. Generated drafts are opaque, so this
  // changes nothing for them.
  const ba = img.bitmap;
  for (let i = 3; i < ba.data.length; i += 4) {
    if (ba.data[i] < 128) {
      ba.data[i - 3] = 255;
      ba.data[i - 2] = 255;
      ba.data[i - 1] = 255;
      ba.data[i] = 255;
    }
  }

  // Kill the background first. The free model never paints pure white, so a
  // plain white strip would leave a pale rectangle behind the character. A
  // flood fill from the border eats only the background region and leaves
  // pale character colours like cream untouched.
  const b0 = img.bitmap;
  const cr = b0.data[0];
  const cg = b0.data[1];
  const cb = b0.data[2];
  const seen = new Uint8Array(b0.width * b0.height);
  const stack = [];
  for (let x = 0; x < b0.width; x++) {
    stack.push(x, (b0.height - 1) * b0.width + x);
  }
  for (let y = 0; y < b0.height; y++) {
    stack.push(y * b0.width, y * b0.width + b0.width - 1);
  }
  const tol = 30;
  while (stack.length) {
    const idx = stack.pop();
    if (seen[idx]) continue;
    const i = idx * 4;
    if (
      Math.abs(b0.data[i] - cr) > tol ||
      Math.abs(b0.data[i + 1] - cg) > tol ||
      Math.abs(b0.data[i + 2] - cb) > tol
    ) {
      seen[idx] = 1;
      continue;
    }
    seen[idx] = 1;
    b0.data[i] = 255;
    b0.data[i + 1] = 255;
    b0.data[i + 2] = 255;
    const x = idx % b0.width;
    const y = (idx - x) / b0.width;
    if (x > 0) stack.push(idx - 1);
    if (x < b0.width - 1) stack.push(idx + 1);
    if (y > 0) stack.push(idx - b0.width);
    if (y < b0.height - 1) stack.push(idx + b0.width);
  }

  // Trace from a small canvas. The medallions show at 84 pixels, so a 360
  // pixel source carries every detail the eye will ever see and keeps the
  // vector under the 200KB budget.
  img.resize(360, Jimp.AUTO);
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const p = Number(cropPct || 84) / 100;
  const c = Math.floor(Math.min(w, h) * p);
  img.crop(Math.floor((w - c) / 2), Math.floor((h - c) / 2), c, c);

  const b = img.bitmap;
  const svg = ImageTracer.imagedataToSVG(
    { width: b.width, height: b.height, data: b.data },
    {
      colorsampling: 0,
      pal: PAL_RGBA,
      numberofcolors: PALETTE.length,
      colorquantcycles: 1,
      blurradius: 0,
      ltres: 2,
      qtres: 1,
      pathomit: 8,
      roundcoords: 1,
      strokewidth: 0,
      viewbox: true,
      desc: false,
    }
  );

  const inner = svg
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
  const noWhite = inner
    .replace(/<path[^>]*fill="#ffffff"[^>]*><\/path>/g, "")
    .replace(/<path[^>]*fill="#ffffff"[^>]*\/>/g, "");

  // Fit the traced art into fitUnits (default 72) inside the 96 unit badge.
  const fit = Number(fitUnits || 72);
  const s = fit / c;
  const wrapped =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">\n` +
    `<g transform="translate(48 48) scale(${s.toFixed(5)}) translate(${-c / 2} ${-c / 2})">\n` +
    `${noWhite}\n</g>\n</svg>\n`;

  fs.writeFileSync(outPath, wrapped);
  console.log("wrote", outPath, fs.statSync(outPath).size, "bytes from", c, "px crop");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
