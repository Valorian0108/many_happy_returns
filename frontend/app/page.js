"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAccount, useReadContract, useReadContracts } from "wagmi";

import TopBar from "@/components/TopBar";
import NetworkNote from "@/components/NetworkNote";
import StockTile from "@/components/StockTile";
import GiftRow from "@/components/GiftRow";
import { STOCKS, stockByAddress } from "@/lib/tokens";
import { giftEscrowAbi } from "@/lib/abi";
import { escrowAddress } from "@/lib/chain";
import useDevView from "@/lib/useDevView";
import useStockBalances from "@/lib/useStockBalances";
import { POLL_MS } from "@/lib/useIncomingGifts";
import {
  shortAddress,
  formatDate,
  formatAmount,
  hasBalance,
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
  const [now, setNow] = useState(0);

  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30000);
    return () => clearInterval(t);
  }, []);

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
    () => gifts.filter((g) => recvSet.has(String(g.giftId)) && g.status === 0),
    [gifts, recvSet]
  );

  return (
    <>
      <TopBar devView={devView} />
      <div className="awning" aria-hidden="true" />
      <NetworkNote />

      {devView ? (
        <div className="wrap">
          <p className="shop-note" style={{ marginBottom: 24 }}>
            Preview mode. Reading {shortAddress(devView)}. Not part of the product.
          </p>
        </div>
      ) : null}

      <main className="wrap">
        <section className="shop-section" aria-labelledby="stocks-h">
          <div className="sec-head">
            <div className="sec-kicker">aisle 01</div>
            <h2 className="sec-title" id="stocks-h">
              Your stocks
            </h2>
          </div>
          <div className="stocks">
            {STOCKS.map((s) => {
              const b = balances[s.symbol];
              const raw = b?.raw ?? 0n;
              return (
                <StockTile
                  key={s.symbol}
                  stock={s}
                  amountLabel={
                    viewAddress ? `${formatAmount(raw, b?.multiplier)} shares` : "--"
                  }
                  canSend={hasBalance(raw)}
                />
              );
            })}
          </div>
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
            <p className="shop-note">No gifts waiting for you.</p>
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
              You haven&apos;t sent any gifts yet.{" "}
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
