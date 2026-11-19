"use client";

import { useEffect } from "react";
import {
  useAccount,
  useReadContracts,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";

import { Button } from "@/components/ui/button";
import { testFaucetAbi } from "@/lib/abi";
import { faucetAddress } from "@/lib/chain";
import { STOCKS } from "@/lib/tokens";
import { formatDate } from "@/lib/format";
import useChainNow from "@/lib/useChainNow";

// Local-midnight gap, so the chip speaks in days the visitor recognises: the
// reopen can land later today (a drip last evening), tomorrow, or later.
function dayGap(a, b) {
  const ma = new Date(a * 1000);
  ma.setHours(0, 0, 0, 0);
  const mb = new Date(b * 1000);
  mb.setHours(0, 0, 0, 0);
  return Math.round((ma.getTime() - mb.getTime()) / 86400000);
}

// The demo stock tap, decision 36, redrawn 18 Nov: one ticket card with the
// bag on it, a real orange key, and a tilted chip once today's pile is gone.
// It lives only in the inbox's empty waiting list, and it carries that empty
// state's own line through `note`, so the page stacks one object with one
// action instead of three dashed boxes. The reopen day is read live from
// canDrip, never guessed. No wallet yet means the key opens the connect
// dialog, because a pile needs somewhere to land.
export default function GetDemoStocks({ note = null, onDone }) {
  const { address, isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const {
    writeContract,
    data: txHash,
    isPending,
    isError,
  } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const configured = STOCKS.filter((s) => s.address);
  const enabled = Boolean(address && faucetAddress && configured.length);

  const { data: canResults, refetch: refetchCan } = useReadContracts({
    contracts: enabled
      ? configured.map((s) => ({
          address: faucetAddress,
          abi: testFaucetAbi,
          functionName: "canDrip",
          args: [address, s.address],
        }))
      : [],
    query: { enabled },
  });

  useEffect(() => {
    if (isSuccess) {
      onDone?.();
      refetchCan();
    }
  }, [isSuccess, onDone, refetchCan]);

  const loading = enabled && !canResults;
  let allowed = !loading;
  let readyAt = 0n;
  if (canResults) {
    for (const r of canResults) {
      const [ok, at] = r.result ?? [false, 0n];
      if (!ok) {
        allowed = false;
        if (at > readyAt) readyAt = at;
      }
    }
  }

  const busy = isPending || isConfirming;
  const closed = enabled && !loading && !allowed;
  const now = useChainNow();
  const readyDays = closed ? dayGap(Number(readyAt), now) : 0;
  const readyLabel =
    readyDays <= 0
      ? "Back later today"
      : readyDays === 1
        ? "Back tomorrow"
        : `Back on ${formatDate(readyAt)}`;

  // The closed line speaks in the same days as the chip beside it, so the two
  // never contradict each other on the same card.
  const closedLine =
    readyDays <= 0
      ? "Check back later today"
      : readyDays === 1
        ? "Check back tomorrow"
        : `Check back on ${formatDate(readyAt)}`;

  const line = busy
    ? isPending
      ? "Check your wallet."
      : "Stocks on the way."
    : closed
      ? closedLine
      : "One free bag a day, every stock at once.";

  return (
    <div className="bag-card">
      <img
        className="bag-card-art"
        src="/art/bag.png"
        alt=""
        width={80}
        height={80}
      />
      <div className="bag-card-main">
        {note ? <p className="bag-card-note">{note}</p> : null}
        <p className="bag-card-line">{line}</p>
        {isError ? (
          <p className="field-error">
            That did not work. Try again in a moment.
          </p>
        ) : null}
      </div>
      <div className="bag-card-side">
        {closed ? (
          <span className="bag-chip">{readyLabel}</span>
        ) : (
          <Button
            disabled={busy}
            onClick={() => {
              if (!isConnected) {
                openConnectModal && openConnectModal();
                return;
              }
              writeContract({
                address: faucetAddress,
                abi: testFaucetAbi,
                functionName: "dripAll",
              });
            }}
          >
            {busy ? line : "Claim today's bag"}
          </Button>
        )}
      </div>
    </div>
  );
}
