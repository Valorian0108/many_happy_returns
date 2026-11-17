"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  useAccount,
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";

import TopBar from "@/components/TopBar";
import NetworkNote from "@/components/NetworkNote";
import GiftRow from "@/components/GiftRow";
import { Button } from "@/components/ui/button";
import { stockByAddress } from "@/lib/tokens";
import { giftEscrowAbi } from "@/lib/abi";
import { escrowAddress } from "@/lib/chain";
import useDevView from "@/lib/useDevView";
import useStockBalances from "@/lib/useStockBalances";
import useChainNow from "@/lib/useChainNow";
import { POLL_MS } from "@/lib/useIncomingGifts";
import {
  shortAddress,
  formatDate,
  formatAmount,
  statusBadge,
  claimSentence,
} from "@/lib/format";

function toastDot(type) {
  if (type === "ok") return "var(--teal)";
  if (type === "error") return "var(--cherry-dark)";
  return "var(--amber)";
}

function friendlyError() {
  return "That didn't go through. Please try again.";
}

// The Sent page owns the two keys that protect your stocks: Refund and
// Cancel. They live here and only here, because Home is a read-only notice
// board. A row shows Refund when the chain allows a refund (refused, or
// pending past its expiry) and Cancel when the chain allows a cancel
// (pending, before unlock). Everything else is a badge and a plain sentence.
export default function Sent() {
  const { address, isConnected } = useAccount();
  const devView = useDevView();
  const [toast, setToast] = useState(null);
  const [txHash, setTxHash] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const viewAddress = devView || address;
  const actionsEnabled = isConnected && !devView;
  // The chain's own clock, never the visitor's: the keys below must agree
  // with what the chain would actually accept.
  const now = useChainNow();

  const balances = useStockBalances(viewAddress);

  const enabled = Boolean(escrowAddress) && Boolean(viewAddress);
  const {
    data: sentIds,
    isLoading: idsLoading,
    refetch: refetchSent,
  } = useReadContract({
    address: escrowAddress || undefined,
    abi: giftEscrowAbi,
    functionName: "getGiftsBySender",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled, refetchInterval: POLL_MS },
  });

  const idList = useMemo(() => (sentIds || []).map(String), [sentIds]);

  const { data: giftResults, refetch: refetchGifts } = useReadContracts({
    contracts: idList.map((id) => ({
      address: escrowAddress,
      abi: giftEscrowAbi,
      functionName: "getGift",
      args: [BigInt(id)],
    })),
    query: { enabled: enabled && idList.length > 0, refetchInterval: POLL_MS },
  });

  const sentGifts = useMemo(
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
        }))
        .sort((a, b) => (b.giftId > a.giftId ? 1 : -1)),
    [giftResults]
  );

  const { writeContractAsync } = useWriteContract();
  const { data: receipt, isSuccess: confirmed } = useWaitForTransactionReceipt({
    hash: txHash || undefined,
  });

  async function run(functionName, giftId) {
    if (!actionsEnabled) return;
    try {
      const hash = await writeContractAsync({
        address: escrowAddress,
        abi: giftEscrowAbi,
        functionName,
        args: [BigInt(giftId)],
      });
      setTxHash(hash);
    } catch {
      setToast({ type: "error", text: friendlyError() });
    }
  }

  useEffect(() => {
    if (!confirmed || !receipt) return;
    // Success is silent: the refetched list already shows the new state.
    refetchSent();
    refetchGifts();
    setTxHash(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  return (
    <>
      <TopBar devView={devView} />
      <div className="awning" aria-hidden="true" />
      <NetworkNote />

      <main className="wrap">
        <div className="sec-head">
          <div className="sec-kicker">the other side of the counter</div>
          <h1 className="sec-title" id="sent-h">
            Gifts you sent
          </h1>
        </div>

        <section className="shop-section" aria-labelledby="sent-list-h">
          <div className="sec-head">
            <div className="sec-kicker">receipts</div>
            <h2 className="sec-title" id="sent-list-h">
              Everything you sent
            </h2>
          </div>
          {!viewAddress ? (
            <p className="shop-note">
              Connect your wallet to see the gifts you have sent.
            </p>
          ) : idsLoading ? (
            <p className="shop-note">Opening your receipts.</p>
          ) : sentGifts.length === 0 ? (
            <p className="shop-note">
              You have sent zero gifts. Impressive, in its own way.{" "}
              <Link href="/send" className="door-word">
                send a gift
              </Link>
            </p>
          ) : (
            sentGifts.map((g) => {
              const stock = stockByAddress(g.stockToken);
              const mult = balances[stock?.symbol]?.multiplier;
              const badge = statusBadge(g.status, g.expiryDate, now);
              const expiredPending =
                g.status === 0 && now >= Number(g.expiryDate);
              const canRefund = g.status === 2 || expiredPending;
              const canCancel = g.status === 0 && now < Number(g.unlockDate);
              return (
                <GiftRow
                  key={String(g.giftId)}
                  stock={stock}
                  addressLine={`to ${shortAddress(g.recipient)}`}
                  message={`${formatAmount(g.amount, mult)} ${stock?.symbol || ""}`}
                  meta={g.message ? `"${g.message}"` : null}
                >
                  <span className={`badge ${badge.className}`}>{badge.label}</span>
                  {g.status === 2 ? (
                    <div className="code-note">
                      {claimSentence(g.refusalReason, g, false)}
                    </div>
                  ) : null}
                  {g.status === 3 ? (
                    <div className="code-note">
                      Returned. Ownership is not a feeling, it&apos;s a fact.
                    </div>
                  ) : null}
                  {expiredPending ? (
                    <div className="code-note">
                      Nobody claimed it. It came back. This is the whole system working.
                    </div>
                  ) : null}
                  {canRefund ? (
                    <Button
                      variant="plain"
                      onClick={() => run("refundGift", g.giftId)}
                      disabled={!actionsEnabled}
                    >
                      Refund
                    </Button>
                  ) : null}
                  {canCancel ? (
                    <Button
                      variant="plain"
                      onClick={() => run("cancelGift", g.giftId)}
                      disabled={!actionsEnabled}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </GiftRow>
              );
            })
          )}
        </section>
      </main>

      {toast ? (
        <div className="shop-toast" role="status">
          <span
            className="toast-dot"
            style={{ background: toastDot(toast.type) }}
            aria-hidden="true"
          />
          <span>{toast.text}</span>
        </div>
      ) : null}
    </>
  );
}
