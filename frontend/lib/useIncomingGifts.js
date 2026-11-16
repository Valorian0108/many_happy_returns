"use client";

import { useMemo } from "react";
import { useReadContract, useReadContracts } from "wagmi";

import { giftEscrowAbi } from "@/lib/abi";
import { escrowAddress } from "@/lib/chain";

// The doorbell interval. The app keeps a quiet eye on the mailbox while it is
// open, so a gift sent to you appears without a refresh. Ten seconds is the
// agreed cadence: live enough to feel like a doorbell, cheap enough to run
// everywhere, including public readers that only answer when asked.
export const POLL_MS = 10000;

// Gifts addressed to an address: the indexed view call for ids, then a getGift
// multicall for the details. Events stay the audit trail, not the list source.
// Shared by the top bar (count sticker and doorbell) and the Inbox page, and
// wagmi dedupes identical queries, so both subscribers share one poll.
export default function useIncomingGifts(viewAddress) {
  const enabled = Boolean(escrowAddress) && Boolean(viewAddress);

  const {
    data: ids,
    isLoading: idsLoading,
    refetch: refetchIds,
  } = useReadContract({
    address: escrowAddress || undefined,
    abi: giftEscrowAbi,
    functionName: "getGiftsByRecipient",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled, refetchInterval: POLL_MS },
  });

  const idList = useMemo(() => (ids || []).map(String), [ids]);

  const { data: giftResults, refetch: refetchGifts } = useReadContracts({
    contracts: idList.map((id) => ({
      address: escrowAddress,
      abi: giftEscrowAbi,
      functionName: "getGift",
      args: [BigInt(id)],
    })),
    query: { enabled: enabled && idList.length > 0, refetchInterval: POLL_MS },
  });

  const gifts = useMemo(
    () =>
      (giftResults || [])
        .map((r) => r?.result)
        .filter(Boolean)
        .map((g) => ({
          giftId: g.giftId,
          sender: g.sender,
          recipient: g.recipient,
          stockToken: g.stockToken,
          amount: g.amount,
          unlockDate: g.unlockDate,
          expiryDate: g.expiryDate,
          message: g.message,
          status: Number(g.status),
          refusalReason: Number(g.refusalReason),
        })),
    [giftResults]
  );

  // Both piles newest first: the newest gift is the one you want to see
  // first, waiting or settled alike.
  const incoming = useMemo(
    () =>
      gifts
        .filter((g) => g.status === 0)
        .sort((a, b) => (b.giftId > a.giftId ? 1 : -1)),
    [gifts]
  );
  const settled = useMemo(
    () =>
      gifts
        .filter((g) => g.status !== 0)
        .sort((a, b) => (b.giftId > a.giftId ? 1 : -1)),
    [gifts]
  );

  return {
    // Null until the chain has answered once, never an early empty list:
    // the doorbell diffs against this, and an empty list before the load
    // would make the first real answer look like a fresh arrival.
    ids: ids ? idList : null,
    gifts,
    incoming,
    settled,
    loading: enabled && idsLoading,
    refetchIds,
    refetchGifts,
  };
}
