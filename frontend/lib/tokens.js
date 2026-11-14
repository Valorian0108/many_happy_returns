// The five stocks the shop shows. Symbols, letters and medallion colours are
// fixed. Addresses come from the environment and differ per chain.
export const STOCKS = [
  {
    symbol: "NVDAc",
    name: "Nvidia",
    letter: "N",
    medal: "medal-amber",
    address: process.env.NEXT_PUBLIC_TOKEN_NVDA || "",
  },
  {
    symbol: "MSTRc",
    name: "Strategy",
    letter: "M",
    medal: "medal-teal",
    address: process.env.NEXT_PUBLIC_TOKEN_MSTR || "",
  },
  {
    symbol: "AAPLc",
    name: "Apple",
    letter: "A",
    medal: "",
    address: process.env.NEXT_PUBLIC_TOKEN_AAPL || "",
  },
  {
    symbol: "TSLAc",
    name: "Tesla",
    letter: "T",
    medal: "",
    address: process.env.NEXT_PUBLIC_TOKEN_TSLA || "",
  },
  {
    symbol: "CRWVc",
    name: "CoreWeave",
    letter: "C",
    medal: "medal-ink",
    address: process.env.NEXT_PUBLIC_TOKEN_CRWV || "",
  },
];

export function stockByAddress(addr) {
  const a = (addr || "").toLowerCase();
  return STOCKS.find((s) => s.address && s.address.toLowerCase() === a) || null;
}

export function stockBySymbol(symbol) {
  return STOCKS.find((s) => s.symbol === symbol) || null;
}
