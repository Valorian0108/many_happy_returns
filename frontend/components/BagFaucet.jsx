"use client";

import { useEffect, useState } from "react";
import {
  useAccount,
  useReadContracts,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";

import { testFaucetAbi } from "@/lib/abi";
import { faucetAddress } from "@/lib/chain";
import { STOCKS } from "@/lib/tokens";

// The bag on the wall is the demo stock tap. One press takes one fixed pile
// of every stock in a single dripAll; the contract's cooldown then closes the
// tap for a day. The line beside the bag is an answer to your click, never a
// resting state of the tap: on load the first message always shows, even when
// today's bag is already taken; after the first click lands it disappears;
// clicking again while the tap is closed earns the second line, and only
// then. The phase lives for this visit only, so a fresh load starts quiet
// again. No wallet yet means the bag opens the connect dialog, because a
// pile needs somewhere to land.
const FIRST =
  "Click this bag once every day. Don't bother again after clicking once.";
const TWICE = "Hey! nothing for you";

export default function BagFaucet({ onDone }) {
  const { address, isConnected } = useAccount();
  const { openConnectModal } = useConnectModal();
  const [phase, setPhase] = useState("fresh");
  const [tookIt, setTookIt] = useState(false);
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
  const enabled = Boolean(
    isConnected && address && faucetAddress && configured.length
  );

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
      setPhase("done");
      setTookIt(true);
      onDone?.();
      refetchCan();
    }
  }, [isSuccess, onDone, refetchCan]);

  const busy = isPending || isConfirming;
  const loading = enabled && !canResults;
  let allowed = true;
  if (canResults) {
    for (const r of canResults) {
      const [ok] = r.result ?? [false, 0n];
      if (!ok) allowed = false;
    }
  }
  const closed = enabled && !loading && (!allowed || tookIt);

  const line = busy
    ? isPending
      ? "Check your wallet"
      : "Stocks on the way"
    : phase === "shoo"
      ? TWICE
      : phase === "done"
        ? ""
        : FIRST;

  const dead = busy || loading;

  return (
    <div className="home-bag">
      <div className="home-bag-copy">
        <p className={`home-bag-line${!busy && phase === "shoo" ? " twice" : ""}`}>
          {line || "\u00A0"}
        </p>
        {isError ? (
          <p className="home-bag-error">That did not work. Try again in a moment.</p>
        ) : null}
      </div>
      <button
        type="button"
        className="home-bag-btn"
        aria-label="Take today's bag"
        disabled={isConnected ? dead : false}
        onClick={() => {
          if (!isConnected) {
            openConnectModal && openConnectModal();
            return;
          }
          if (dead) return;
          if (closed) {
            setPhase("shoo");
            return;
          }
          writeContract({
            address: faucetAddress,
            abi: testFaucetAbi,
            functionName: "dripAll",
          });
        }}
      >
        <img src="/art/bag.png" alt="" width={80} height={80} />
      </button>
    </div>
  );
}
