"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useAccount, useReadContract, useReadContracts } from "wagmi";

import TopBar from "@/components/TopBar";
import GetDemoStocks from "@/components/GetDemoStocks";
import NetworkNote from "@/components/NetworkNote";
import StockTile from "@/components/StockTile";
import GiftRow from "@/components/GiftRow";
import { STOCKS, stockByAddress } from "@/lib/tokens";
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
} from "@/lib/format";

// Home is the shop's notice board and nothing more. It reads your stocks and
// your two gift lists, and every clickable thing on it is a door into the page
// that owns the action: a tile's Send key into Send, a waiting row into Inbox,
// a sent row into Sent. No key on this page touches the chain.
export default function Home() {
  const { address } = useAccount();

  // Dev-only inspection: read the page as a given address without a wallet.
  const devView = useDevView();
  // The chain's own clock, so the badges here can never disagree with the
  // pages that own the actions.
  const now = useChainNow();

  const viewAddress = devView || address;

  // Balances and live multipliers, one multicall.
  const balances = useStockBalances(viewAddress);

  // Gift ids from the two indexed view calls. Events are the audit trail, not
  // the list source.
  const giftReadsEnabled = Boolean(escrowAddress) && Boolean(viewAddress);
  const { data: sentIds } = useReadContract({
    address: escrowAddress || undefined,
    abi: giftEscrowAbi,
    functionName: "getGiftsBySender",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled: giftReadsEnabled, refetchInterval: POLL_MS },
  });
  const { data: recvIds } = useReadContract({
    address: escrowAddress || undefined,
    abi: giftEscrowAbi,
    functionName: "getGiftsByRecipient",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled: giftReadsEnabled, refetchInterval: POLL_MS },
  });

  const allIds = useMemo(() => {
    const set = new Set();
    (sentIds || []).forEach((x) => set.add(x.toString()));
    (recvIds || []).forEach((x) => set.add(x.toString()));
    return Array.from(set);
  }, [sentIds, recvIds]);

  const { data: giftResults } = useReadContracts({
    contracts: allIds.map((id) => ({
      address: escrowAddress,
      abi: giftEscrowAbi,
      functionName: "getGift",
      args: [BigInt(id)],
    })),
    query: {
      enabled: allIds.length > 0 && Boolean(escrowAddress),
      refetchInterval: POLL_MS,
    },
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

  const sentSet = useMemo(() => new Set((sentIds || []).map(String)), [sentIds]);
  const recvSet = useMemo(() => new Set((recvIds || []).map(String)), [recvIds]);

  const sentGifts = useMemo(
    () =>
      gifts
        .filter((g) => sentSet.has(String(g.giftId)))
        .sort((a, b) => (b.giftId > a.giftId ? 1 : -1)),
    [gifts, sentSet]
  );

  const incoming = useMemo(
    () =>
      gifts
        .filter((g) => recvSet.has(String(g.giftId)) && g.status === 0)
        .sort((a, b) => (b.giftId > a.giftId ? 1 : -1)),
    [gifts, recvSet]
  );

  // The shelf: only stocks you actually hold, biggest holding first, each
  // wearing a size step by rank so the shelf reads as a bag rather than a
  // grid of clones. Ties share a size. Empty stocks are simply not here.
  const held = useMemo(() => {
    if (!viewAddress) return [];
    const list = STOCKS.map((s) => ({
      stock: s,
      raw: balances[s.symbol]?.raw ?? 0n,
    }))
      .filter((x) => x.raw > 0n)
      .sort((a, b) => (a.raw > b.raw ? -1 : a.raw < b.raw ? 1 : 0));
    let lastRaw = null;
    let lastRank = 0;
    return list.map((x, i) => {
      const rank =
        lastRaw !== null && x.raw === lastRaw
          ? lastRank
          : i < 1
          ? 1
          : i < 2
          ? 2
          : i < 3
          ? 3
          : 4;
      lastRaw = x.raw;
      lastRank = rank;
      return { ...x, rank };
    });
  }, [balances, viewAddress]);

  return (
    <>
      <TopBar devView={devView} />
      <div className="awning" aria-hidden="true" />
      <NetworkNote />

      <main className="wrap">
        <section className="shop-section" aria-labelledby="stocks-h">
          <div className="sec-head">
            <div className="sec-kicker">aisle 01</div>
            <h2 className="sec-title" id="stocks-h">
              Your stocks
            </h2>
          </div>
          {!viewAddress ? (
            <p className="shop-note">
              Connect your wallet to see your shelf.
            </p>
          ) : held.length === 0 ? (
            <>
              <p className="shop-note">
                Empty bag. Technically still a bag. Gifts that arrive land here.{" "}
                <Link href="/inbox" className="door-word">
                  open your inbox
                </Link>
              </p>
              <GetDemoStocks onDone={balances.refetch} />
            </>
          ) : (
            <div className="shelf">
              {held.map((h) => (
                <StockTile
                  key={h.stock.symbol}
                  stock={h.stock}
                  rank={h.rank}
                  amountLabel={`${formatAmount(
                    h.raw,
                    balances[h.stock.symbol]?.multiplier
                  )} shares`}
                  canSend
                />
              ))}
            </div>
          )}
        </section>

        <section className="shop-section" aria-labelledby="inbox-h">
          <div className="sec-head">
            <div className="sec-kicker">aisle 02</div>
            <h2 className="sec-title" id="inbox-h">
              Gifts for you
            </h2>
          </div>
          {!viewAddress ? (
            <p className="shop-note">Connect your wallet to see gifts waiting for you.</p>
          ) : incoming.length === 0 ? (
            <p className="shop-note">
              Nothing is waiting for you. This is not a bug.
            </p>
          ) : (
            incoming.map((g) => {
              const stock = stockByAddress(g.stockToken);
              const mult = balances[stock?.symbol]?.multiplier;
              const badge = statusBadge(g.status, g.expiryDate, now);
              return (
                <GiftRow
                  key={String(g.giftId)}
                  stock={stock}
                  addressLine={`from ${shortAddress(g.sender)}`}
                  message={
                    g.message
                      ? `"${g.message}"`
                      : `${formatAmount(g.amount, mult)} ${stock?.symbol || ""}`
                  }
                  meta={`unlocks ${formatDate(g.unlockDate)} · expires ${formatDate(g.expiryDate)}`}
                >
                  <span className={`badge ${badge.className}`}>{badge.label}</span>
                  <Link href="/inbox" className="door-word">
                    open your inbox
                  </Link>
                </GiftRow>
              );
            })
          )}
        </section>

        <section className="shop-section" aria-labelledby="sent-h">
          <div className="sec-head">
            <div className="sec-kicker">aisle 03</div>
            <h2 className="sec-title" id="sent-h">
              Gifts you sent
            </h2>
          </div>
          {!viewAddress ? (
            <p className="shop-note">Connect your wallet to see the gifts you have sent.</p>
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
              return (
                <GiftRow
                  key={String(g.giftId)}
                  stock={stock}
                  addressLine={`to ${shortAddress(g.recipient)}`}
                  message={`${formatAmount(g.amount, mult)} ${stock?.symbol || ""}`}
                  meta={g.message ? `"${g.message}"` : null}
                >
                  <span className={`badge ${badge.className}`}>{badge.label}</span>
                  <Link href="/sent" className="door-word">
                    see it in sent
                  </Link>
                </GiftRow>
              );
            })
          )}
        </section>
      </main>
    </>
  );
}
