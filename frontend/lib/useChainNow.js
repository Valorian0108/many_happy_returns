"use client";

import { useBlock } from "wagmi";

import { POLL_MS } from "@/lib/useIncomingGifts";

// The shop keeps its clock by the chain. Whether a gift has expired, can
// still be cancelled or can be taken back is decided onchain against the
// chain's own time, so the pages that show those words read that same time
// here instead of trusting the visitor's device clock. Until the first read
// arrives the device clock stands in; in normal life the two agree, and
// nothing waits on a load.
// The poll rides the same cadence as every other read, and wagmi dedupes
// identical queries, so a page wears one clock however many rows read it.
export default function useChainNow() {
  const { data: block } = useBlock({
    query: { refetchInterval: POLL_MS },
  });
  if (block && block.timestamp != null) return Number(block.timestamp);
  return Math.floor(Date.now() / 1000);
}
