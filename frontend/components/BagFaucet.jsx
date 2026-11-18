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
// tap for a day. The line beside the bag states what the tap is while it is
// open, "Click once a day. A free demo stock, on the house.", and turns into
// its used state, "Come back tomorrow.", the moment today's pile is gone,
// whether it was taken this visit or before it. Clicking a closed tap repeats
// the used line in cherry, so a second click still answers. While a drip is
// in flight the line narrates the wallet and the wait. No wallet yet means
// the bag opens the connect dialog, because a pile needs somewhere to land.
const FIRST = "Click once a day. A free demo stock, on the house.";
const USED = "Come back tomorrow.";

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
    : closed
      ? USED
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
