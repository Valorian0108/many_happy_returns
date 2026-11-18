"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useAccount, useReadContract, useReadContracts } from "wagmi";

import HomeHeader from "@/components/HomeHeader";
import HomeShelf from "@/components/HomeShelf";
import HeroStill from "@/components/HeroStill";
import BagFaucet from "@/components/BagFaucet";
import NetworkNote from "@/components/NetworkNote";
import { stockByAddress } from "@/lib/tokens";
import { tokenImage } from "@/lib/tokenImages";
import { giftEscrowAbi } from "@/lib/abi";
import { escrowAddress } from "@/lib/chain";
import useDevView from "@/lib/useDevView";
import useStockBalances from "@/lib/useStockBalances";
import useChainNow from "@/lib/useChainNow";
import { POLL_MS } from "@/lib/useIncomingGifts";
import {
  shortAddress,
  formatAmount,
  statusBadge,
} from "@/lib/format";

// Home is the shop front and nothing more. The counter window holds the one
// sentence and the door into Send; the rail holds the waiting ticket, the
// last sent postcard and the bag on the wall; the plank holds four coins from
// the rotating queue. Every clickable thing is a door into the page that owns
// the action, except the bag, which is the demo stock tap. No key on this page
// touches the chain but the bag.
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

  const firstWaiting = incoming[0] || null;
  const waitingStock = firstWaiting ? stockByAddress(firstWaiting.stockToken) : null;
  const waitingArt = waitingStock ? tokenImage(waitingStock.symbol) : null;

  const lastSent = sentGifts[0] || null;
  const lastSentStock = lastSent ? stockByAddress(lastSent.stockToken) : null;
  const lastSentArt = lastSentStock ? tokenImage(lastSentStock.symbol) : null;
  const lastSentReturned = lastSent ? lastSent.status === 3 : false;
  const lastSentBadge = lastSent
    ? statusBadge(lastSent.status, lastSent.expiryDate, now)
    : null;

  return (
    <div className="home-stage">
      <HomeHeader devView={devView} />
      <NetworkNote />

      <main className="home-main">
        {incoming.length > 0 ? (
          <div className="home-banner" role="status">
            <div className="home-banner-main">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#33221d"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <path d="M3 6h18v12H3z" />
                <path d="m3 7 9 6 9-6" />
              </svg>
              <span className="home-banner-yo">yo you got an incoming gift</span>
              <span className="home-banner-count">{incoming.length}</span>
            </div>
            <div className="home-banner-stub">
              <Link href="/inbox">open your inbox</Link>
            </div>
          </div>
        ) : null}

        <div className="home-grid">
          <section className="home-counter" aria-labelledby="home-hero">
            <div className="home-counter-body">
              <div className="home-kicker">the counter</div>
              <h1 id="home-hero">Pick a stock. Tuck a note. Send it.</h1>
              <HeroStill />
              <Link className="home-key" href="/send">
                Start a gift
              </Link>
            </div>
            <div className="home-sill" aria-hidden="true">
              <div className="home-step">
                <b>01</b>
                <span>pick a stock</span>
              </div>
              <div className="home-step">
                <b>02</b>
                <span>tuck a note</span>
              </div>
              <div className="home-step">
                <b>03</b>
                <span>send it</span>
              </div>
            </div>
          </section>

          <aside className="home-rail">
            <div className="home-ticket-wrap">
              <div className="home-ticket">
                <div className="home-ticket-head">
                  <span className="home-ticket-title">waiting for you</span>
                  {incoming.length > 0 ? (
                    <span className="home-ticket-badge">{incoming.length}</span>
                  ) : null}
                </div>
                {firstWaiting ? (
                  <>
                    <div className="home-ticket-row">
                      <div className="home-mini">
                        {waitingArt ? (
                          <img src={waitingArt} alt="" aria-hidden="true" />
                        ) : (
                          waitingStock?.letter
                        )}
                      </div>
                      <div className="home-ticket-main">
                        <div className="home-ticket-line">
                          {formatAmount(
                            firstWaiting.amount,
                            balances[waitingStock?.symbol]?.multiplier
                          )}{" "}
                          {waitingStock?.symbol || ""}
                        </div>
                        <div className="home-ticket-meta">
                          from {shortAddress(firstWaiting.sender)}
                        </div>
                      </div>
                    </div>
                    <div className="home-ticket-stub">
                      <Link href="/inbox">open it</Link>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="home-ticket-note">
                      Nothing is waiting for you. This is not a bug.
                    </p>
                    <div className="home-ticket-stub">
                      <Link href="/inbox">open your inbox</Link>
                    </div>
                  </>
                )}
              </div>
            </div>

            <article className="home-postcard">
              {lastSent ? (
                <>
                  <div className="home-postcard-stamp">
                    {String(lastSent.giftId)}
                  </div>
                  {lastSentReturned ? (
                    <div className="home-postmark">
                      <b>RETURNED</b>
                      <span>no longer yours</span>
                    </div>
                  ) : (
                    <div className="home-postmark">
                      <b>{lastSentBadge.label.toUpperCase()}</b>
                    </div>
                  )}
                  <div className="home-ticket-title">last sent</div>
                  <div className="home-postcard-row">
                    <div className="home-mini">
                      {lastSentArt ? (
                        <img src={lastSentArt} alt="" aria-hidden="true" />
                      ) : (
                        lastSentStock?.letter
                      )}
                    </div>
                    <div className="home-ticket-main">
                      <div className="home-ticket-line">
                        {formatAmount(
                          lastSent.amount,
                          balances[lastSentStock?.symbol]?.multiplier
                        )}{" "}
                        {lastSentStock?.symbol || ""}
                      </div>
                      <div className="home-ticket-meta">
                        to {shortAddress(lastSent.recipient)}
                      </div>
                      {lastSentReturned ? (
                        <div className="home-postcard-note">Finders keepers.</div>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="home-ticket-title">last sent</div>
                  <p className="home-ticket-note">
                    You have sent zero gifts. Impressive, in its own way.{" "}
                    <Link href="/send" className="door-word">
                      send a gift
                    </Link>
                  </p>
                </>
              )}
            </article>

            <BagFaucet onDone={balances.refetch} />
          </aside>
        </div>

        <HomeShelf balances={balances} connected={Boolean(viewAddress)} />

        {!viewAddress ? (
          <p className="home-connect-note">Connect your wallet to see your shelf.</p>
        ) : null}
      </main>

      <div className="home-floor">
        <p className="home-foot">
          These are demo stocks. They have never been worth anything and never
          will be.
        </p>
        <div className="home-crate" aria-hidden="true">
          DEMO
        </div>
      </div>
    </div>
  );
}
