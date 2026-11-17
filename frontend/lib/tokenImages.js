// Character art per stock, Phase 5 step 5.1. The final set, decision 51:
// library lineal-color shapes traced through trace-art.js and locked to the
// shop palette, living in Assets/tokens-lib and copied here under the five
// canonical names. Every medallion slot in the app reads this one map, so a
// future set change is again just five files. Unknown tokens fall back to
// the letter.
export const TOKEN_IMAGES = {
  NVDAc: "/art/nvda.svg",
  MSTRc: "/art/mstr.svg",
  AAPLc: "/art/aapl.svg",
  TSLAc: "/art/tsla.svg",
  CRWVc: "/art/crwv.svg",
};

export function tokenImage(symbol) {
  return TOKEN_IMAGES[symbol] || null;
}
