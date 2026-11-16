"use client";

import { useEffect } from "react";
import {
  useAccount,
  useReadContracts,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";

import { Button } from "@/components/ui/button";
import { testFaucetAbi } from "@/lib/abi";
import { faucetAddress } from "@/lib/chain";
import { STOCKS } from "@/lib/tokens";

// The demo stock tap, decision 36. It lives only inside the two empty states:
// the empty shelf on Home and the empty waiting list on Inbox. No page, no nav
// entry. One press takes one fixed pile of every stock in a single dripAll;
// the contract's cooldown then closes the tap for a day and the button says
// which day it reopens, read live from canDrip rather than guessed locally.
export default function GetDemoStocks({ onDone }) {
  const { address, isConnected } = useAccount();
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
  const enabled = Boolean(isConnected && address && faucetAddress && configured.length);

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

  if (!enabled) return null;

  const loading = !canResults;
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
  const label = busy
    ? isPending
      ? "Check your wallet"
      : "Stocks on the way"
    : allowed || loading
      ? "Get demo stocks"
      : `More demo stocks on ${new Date(Number(readyAt) * 1000).toLocaleDateString(
          undefined,
          { day: "numeric", month: "short" }
        )}`;

  return (
    <div className="demo-drip">
      <p className="shop-note">
        The shopkeeper keeps a pile of demo stocks behind the counter. Take a
        small bag of each, once a day.
      </p>
      <Button
        size="wide"
        disabled={!allowed || busy || loading}
        onClick={() =>
          writeContract({
            address: faucetAddress,
            abi: testFaucetAbi,
            functionName: "dripAll",
          })
        }
      >
        {label}
      </Button>
      {isError ? (
        <p className="field-error">That did not work. Try again in a moment.</p>
      ) : null}
    </div>
  );
}
