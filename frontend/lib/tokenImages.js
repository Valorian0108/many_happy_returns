// Character art per stock, Phase 5 step 5.1. EMPTY BY USER RULING, 17 Nov 2026:
// the traced lineal-color set (decision 51) came off the medallions after the
// user saw it live, to be addressed later. The five SVGs stay parked in
// public/art and Assets/tokens-lib, so restoring the set is five lines here.
// Until then every medallion shows the letter fallback.
export const TOKEN_IMAGES = {
  // NVDAc: "/art/nvda.svg",
  // MSTRc: "/art/mstr.svg",
  // AAPLc: "/art/aapl.svg",
  // TSLAc: "/art/tsla.svg",
  // CRWVc: "/art/crwv.svg",
};

export function tokenImage(symbol) {
  return TOKEN_IMAGES[symbol] || null;
}
