"use client";

import { useMemo } from "react";
import { useReadContracts } from "wagmi";

import { STOCKS } from "@/lib/tokens";
import { stockTokenAbi } from "@/lib/abi";

const ONE = 10n ** 18n;

// Balances and live multipliers for every configured stock, one multicall.
// The multiplier is read live per token and never assumed to be 1e18.
export default function useStockBalances(viewAddress) {
  const configuredStocks = useMemo(() => STOCKS.filter((s) => s.address), []);

  const balanceContracts = useMemo(
    () =>
      configuredStocks.flatMap((s) => [
        {
          address: s.address,
          abi: stockTokenAbi,
          functionName: "balanceOf",
          args: [viewAddress],
        },
        { address: s.address, abi: stockTokenAbi, functionName: "uiMultiplier" },
      ]),
    [configuredStocks, viewAddress]
  );

  const { data: balanceResults, refetch } = useReadContracts({
    contracts: balanceContracts,
    query: { enabled: Boolean(viewAddress) && configuredStocks.length > 0 },
  });

  return useMemo(() => {
    const map = {};
    configuredStocks.forEach((s, i) => {
      map[s.symbol] = {
        raw: balanceResults?.[i * 2]?.result ?? 0n,
        multiplier: balanceResults?.[i * 2 + 1]?.result ?? ONE,
      };
    });
    // refetch rides along on the map under a key no stock symbol can take, so
    // the faucet button can refresh the shelf the moment a drip lands.
    map.refetch = refetch;
    return map;
  }, [configuredStocks, balanceResults, refetch]);
}
