"use client";

import { useEffect, useRef, useState } from "react";
import {
  useAccount,
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { decodeEventLog } from "viem";

import HomeHeader from "@/components/HomeHeader";
import GetDemoStocks from "@/components/GetDemoStocks";
import NetworkNote from "@/components/NetworkNote";
import EnvelopeCard from "@/components/EnvelopeCard";
import ClaimModal from "@/components/ClaimModal";
import { Button } from "@/components/ui/button";
import { stockByAddress } from "@/lib/tokens";
import { giftEscrowAbi, eligibilityGateAbi } from "@/lib/abi";
import { escrowAddress, gateAddress } from "@/lib/chain";
import useDevView from "@/lib/useDevView";
import useStockBalances from "@/lib/useStockBalances";
import useIncomingGifts, { POLL_MS } from "@/lib/useIncomingGifts";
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

export default function Inbox() {
  const { address, isConnected } = useAccount();
  const devView = useDevView();
  const [toast, setToast] = useState(null);
  const [txHash, setTxHash] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  // The claim modal: which gift's room is open, as a snapshot taken when the
  // door opened, plus a refusal sentence if the chain refused the attempt.
  // claimResult carries the outcome of the attempt made from this room:
  // "ok" runs the unwrap show, "refused" and "error" settle the box back to
  // sealed. The room stays open on success now, because the unwrap is the
  // feedback.
  const [open, setOpen] = useState(null);
  const [refusal, setRefusal] = useState(null);
  const [claimResult, setClaimResult] = useState(null);
  // The settled pile reads like a test database when it prints every gift the
  // wallet ever touched. Show the three most recent by default and let a link
  // open the rest; the waiting pile stays whole because it is actionable.
  const [settledAll, setSettledAll] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const viewAddress = devView || address;
  const actionsEnabled = isConnected && !devView;

  const balances = useStockBalances(viewAddress);
  const { incoming, settled, loading, refetchIds, refetchGifts } =
    useIncomingGifts(viewAddress);

  // The opening moment: when a gift's state flips from waiting to settled
  // while the page is open, which is when your claim confirms, its envelope
  // flap lifts once. Previous states are tracked per id and the flip class
  // is held a beat longer than the keyframe, then cleared.
  const prevStatus = useRef(new Map());
  const [openingIds, setOpeningIds] = useState(() => new Set());
  useEffect(() => {
    const flipped = [];
    for (const g of [...incoming, ...settled]) {
      const id = String(g.giftId);
      if (prevStatus.current.get(id) === 0 && g.status !== 0) flipped.push(id);
      prevStatus.current.set(id, g.status);
    }
    if (flipped.length === 0) return;
    setOpeningIds((cur) => new Set([...cur, ...flipped]));
    const t = setTimeout(() => {
      setOpeningIds((cur) => {
        const next = new Set(cur);
        for (const id of flipped) next.delete(id);
        return next;
      });
    }, 900);
    return () => clearTimeout(t);
  }, [incoming, settled]);

  // canClaim for each waiting gift, in order, kept fresh by the same cadence.
  const { data: claimResults, refetch: refetchClaims } = useReadContracts({
    contracts: incoming.map((g) => ({
      address: escrowAddress,
      abi: giftEscrowAbi,
      functionName: "canClaim",
      args: [g.giftId],
    })),
    query: {
      enabled: incoming.length > 0 && Boolean(escrowAddress),
      refetchInterval: POLL_MS,
    },
  });

  // Whether this wallet is on the app blocklist. Only used to pick the right
  // AdminBlocked sentence; never guessed.
  const { data: userBlocked } = useReadContract({
    address: gateAddress || undefined,
    abi: eligibilityGateAbi,
    functionName: "blockedAddresses",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled: Boolean(gateAddress) && Boolean(viewAddress) },
  });

  const { writeContractAsync } = useWriteContract();
  const { data: receipt, isSuccess: confirmed } = useWaitForTransactionReceipt({
    hash: txHash || undefined,
  });

  async function claim(giftId) {
    if (!actionsEnabled) return;
    try {
      setLastAction({ giftId: String(giftId) });
      setClaimResult(null);
      const hash = await writeContractAsync({
        address: escrowAddress,
        abi: giftEscrowAbi,
        functionName: "claimGift",
        args: [BigInt(giftId)],
      });
      setTxHash(hash);
    } catch {
      // Rejected signature or a chain that would not take it: the box in the
      // room settles back to sealed with its plain line, so no toast here.
      setClaimResult("error");
    }
  }

  useEffect(() => {
    if (!confirmed || !receipt) return;
    refetchIds();
    refetchGifts();
    refetchClaims();

    let refused = false;
    for (const log of receipt.logs || []) {
      try {
        const d = decodeEventLog({
          abi: giftEscrowAbi,
          data: log.data,
          topics: log.topics,
        });
        if (d.eventName === "GiftRefused") refused = true;
      } catch {
        // not one of ours
      }
    }

    // Success keeps the room open: the unwrap show inside the modal is the
    // feedback now, and the envelope opening in the list behind it plays at
    // the same time. A refusal keeps its sentence inside the modal when the
    // room is still open on that gift, and falls back to the toast only if
    // the room was already closed.
    if (lastAction) {
      const roomOpen = open && open.id === lastAction.giftId;
      if (receipt.status === "success" && !refused) {
        setClaimResult("ok");
        setRefusal(null);
      } else {
        const text = refused
          ? "This gift can't be claimed right now. The sender may be able to get the stocks back."
          : friendlyError();
        if (roomOpen) {
          if (refused) setRefusal(text);
          setClaimResult("refused");
        } else {
          setToast({ type: "error", text });
        }
      }
    }
    setTxHash(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  // The open room keeps the snapshot it took at the door, but while the gift
  // is still in the waiting list the live canClaim wins, so a rule that
  // changes while the room is open is honoured.
  let openAllowed = open?.allowed;
  let openCode = open?.code;
  if (open) {
    const oi = incoming.findIndex((g) => String(g.giftId) === open.id);
    const live = oi >= 0 ? claimResults?.[oi]?.result : null;
    if (live) {
      openAllowed = live[0] === true;
      openCode = live[1];
    }
  }
  const openStock = open ? stockByAddress(open.gift.stockToken) : null;

  return (
    <>
      <HomeHeader devView={devView} />
      <NetworkNote />

      <main className="wrap page-main">
        <div className="sec-head">
          <div className="sec-kicker">the pickup counter</div>
          <h1 className="sec-title" id="inbox-h">
            Inbox
          </h1>
        </div>

        {/* one big title per page (18 Nov ruling): the piles wear small
            labels, never second headings */}
        <section className="shop-section" aria-labelledby="waiting-h">
          <h2 className="list-label" id="waiting-h">
            Waiting
          </h2>
          {!viewAddress ? (
            <p className="shop-note">Connect your wallet to see gifts waiting for you.</p>
          ) : loading ? (
            <p className="shop-note">Opening your mailbox.</p>
          ) : incoming.length === 0 ? (
            <GetDemoStocks
              note="Nothing is waiting for you in the bag right now."
              onDone={balances.refetch}
            />
          ) : (
            incoming.map((g, i) => {
              const stock = stockByAddress(g.stockToken);
              const mult = balances[stock?.symbol]?.multiplier;
              const claim = claimResults?.[i]?.result;
              const allowed = claim?.[0] === true;
              const code = claim?.[1];
              return (
                <EnvelopeCard
                  key={String(g.giftId)}
                  stock={stock}
                  open={false}
                  addressLine={`from ${shortAddress(g.sender)}`}
                  message={
                    g.message
                      ? `"${g.message}"`
                      : `${formatAmount(g.amount, mult)} ${stock?.symbol || ""}`
                  }
                  meta={`unlocks ${formatDate(g.unlockDate)} · expires ${formatDate(g.expiryDate)}`}
                >
                  <Button
                    variant={allowed ? "default" : "plain"}
                    onClick={() => {
                      setRefusal(null);
                      setClaimResult(null);
                      setOpen({ id: String(g.giftId), gift: g, allowed, code });
                    }}
                    disabled={!allowed}
                  >
                    Claim
                  </Button>
                  {!allowed && code != null ? (
                    <div className="code-note">
                      {claimSentence(code, g, Boolean(userBlocked))}
                    </div>
                  ) : null}
                </EnvelopeCard>
              );
            })
          )}
        </section>

        {viewAddress && settled.length > 0 ? (
          <section className="shop-section" aria-labelledby="settled-h">
            <h2 className="list-label" id="settled-h">
              Settled
            </h2>
            {(settledAll ? settled : settled.slice(0, 3)).map((g) => {
              const stock = stockByAddress(g.stockToken);
              const mult = balances[stock?.symbol]?.multiplier;
              const badge = statusBadge(g.status, g.expiryDate, 0);
              return (
                <EnvelopeCard
                  key={String(g.giftId)}
                  stock={stock}
                  open
                  opening={openingIds.has(String(g.giftId))}
                  addressLine={`from ${shortAddress(g.sender)}`}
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
                </EnvelopeCard>
              );
            })}
            {settled.length > 3 ? (
              <button
                type="button"
                className="list-more"
                onClick={() => setSettledAll((v) => !v)}
              >
                {settledAll
                  ? "show fewer"
                  : `show all ${settled.length} settled gifts`}
              </button>
            ) : null}
          </section>
        ) : null}
      </main>

      {open ? (
        <ClaimModal
          gift={open.gift}
          stock={openStock}
          multiplier={balances[openStock?.symbol]?.multiplier}
          allowed={openAllowed}
          code={openCode}
          userBlocked={userBlocked}
          devView={Boolean(devView)}
          claimState={
            claimResult
              ? claimResult === "ok"
                ? "confirmed"
                : "failed"
              : txHash
                ? "pending"
                : "idle"
          }
          refusal={refusal}
          onOpenIt={() => claim(open.gift.giftId)}
          onClose={() => {
            setOpen(null);
            setRefusal(null);
            setClaimResult(null);
          }}
        />
      ) : null}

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
