// Character art per stock, Phase 5 step 5.1. Style B is wired as the interim
// set, decision 38: the final art direction is still open, and switching it
// later means replacing five files in public/art, because every medallion slot
// in the app reads this one map. Unknown tokens fall back to the letter.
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
