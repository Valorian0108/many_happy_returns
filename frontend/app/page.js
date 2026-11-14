"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useAccount,
  useReadContract,
  useReadContracts,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import { decodeEventLog } from "viem";

import TopBar from "@/components/TopBar";
import StockTile from "@/components/StockTile";
import GiftRow from "@/components/GiftRow";
import { Button } from "@/components/ui/button";
import { STOCKS, stockByAddress } from "@/lib/tokens";
import { giftEscrowAbi, eligibilityGateAbi, stockTokenAbi } from "@/lib/abi";
import { escrowAddress, gateAddress } from "@/lib/chain";
import {
  shortAddress,
  formatDate,
  formatAmount,
  hasBalance,
  statusBadge,
  claimSentence,
} from "@/lib/format";

const ONE = 10n ** 18n;

function toastDot(type) {
  if (type === "ok") return "var(--teal)";
  if (type === "error") return "var(--cherry-dark)";
  return "var(--amber)";
}

function friendlyError() {
  return "That didn't go through. Please try again.";
}

export default function Home() {
  const { address, isConnected } = useAccount();

  // Dev-only inspection: read the page as a given address without a wallet, so
  // a screenshot or a look needs no extension. Never active in production.
  const [devView, setDevView] = useState(null);
  const [now, setNow] = useState(0);
  const [toast, setToast] = useState(null);
  const [txHash, setTxHash] = useState(null);
  const [lastAction, setLastAction] = useState(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      const p = new URLSearchParams(window.location.search).get("as");
      if (p && /^0x[0-9a-fA-F]{40}$/.test(p)) setDevView(p);
    }
  }, []);

  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const viewAddress = devView || address;
  const actionsEnabled = isConnected && !devView;

  const configuredStocks = useMemo(() => STOCKS.filter((s) => s.address), []);

  // Balances and live multipliers, one multicall.
  const balanceContracts = useMemo(
    () =>
      configuredStocks.flatMap((s) => [
        {
          address: s.address,
          abi: stockTokenAbi,
          functionName: "balanceOf",
          args: [viewAddress],
        },
        { address: s.address, abi: stockTokenAbi, functionName: "uiMultiplier" },
      ]),
    [configuredStocks, viewAddress]
  );

  const { data: balanceResults } = useReadContracts({
    contracts: balanceContracts,
    query: { enabled: Boolean(viewAddress) && configuredStocks.length > 0 },
  });

  const balances = useMemo(() => {
    const map = {};
    configuredStocks.forEach((s, i) => {
      map[s.symbol] = {
        raw: balanceResults?.[i * 2]?.result ?? 0n,
        multiplier: balanceResults?.[i * 2 + 1]?.result ?? ONE,
      };
    });
    return map;
  }, [configuredStocks, balanceResults]);

  // Gift ids from the two indexed view calls. Events are the audit trail, not
  // the list source.
  const giftReadsEnabled = Boolean(escrowAddress) && Boolean(viewAddress);
  const { data: sentIds, refetch: refetchSent } = useReadContract({
    address: escrowAddress || undefined,
    abi: giftEscrowAbi,
    functionName: "getGiftsBySender",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled: giftReadsEnabled },
  });
  const { data: recvIds, refetch: refetchRecv } = useReadContract({
    address: escrowAddress || undefined,
    abi: giftEscrowAbi,
    functionName: "getGiftsByRecipient",
    args: viewAddress ? [viewAddress] : undefined,
    query: { enabled: giftReadsEnabled },
  });

  const allIds = useMemo(() => {
    const set = new Set();
    (sentIds || []).forEach((x) => set.add(x.toString()));
    (recvIds || []).forEach((x) => set.add(x.toString()));
    return Array.from(set);
  }, [sentIds, recvIds]);

  const { data: giftResults, refetch: refetchGifts } = useReadContracts({
    contracts: allIds.map((id) => ({
      address: escrowAddress,
      abi: giftEscrowAbi,
      functionName: "getGift",
      args: [BigInt(id)],
    })),
    query: { enabled: allIds.length > 0 && Boolean(escrowAddress) },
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

  // canClaim for each incoming gift, in order.
  const { data: claimResults, refetch: refetchClaims } = useReadContracts({
    contracts: incoming.map((g) => ({
      address: escrowAddress,
      abi: giftEscrowAbi,
      functionName: "canClaim",
      args: [g.giftId],
    })),
    query: { enabled: incoming.length > 0 && Boolean(escrowAddress) },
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

  // Actions: refund, cancel, claim.
  const { writeContractAsync } = useWriteContract();
  const { data: receipt, isSuccess: confirmed } = useWaitForTransactionReceipt({
    hash: txHash || undefined,
  });

  async function run(functionName, giftId) {
    if (!actionsEnabled) return;
    try {
      setLastAction({ functionName, giftId: String(giftId) });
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
    refetchGifts();
    refetchSent();
    refetchRecv();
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

    // Success is silent: the refetched lists already show the new state. Only a
    // refusal gets a toast, because it is the one outcome the lists cannot
    // explain on their own.
    if (lastAction?.functionName === "claimGift" && refused) {
      setToast({
        type: "error",
        text: "This gift can't be claimed right now. The sender can get the stocks back.",
      });
    }
    setTxHash(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  return (
    <>
      <TopBar devView={devView} />
      <div className="awning" aria-hidden="true" />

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
            incoming.map((g, i) => {
              const stock = stockByAddress(g.stockToken);
              const mult = balances[stock?.symbol]?.multiplier;
              const claim = claimResults?.[i]?.result;
              const allowed = claim?.[0] === true;
              const code = claim?.[1];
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
                  <Button
                    variant={allowed ? "default" : "plain"}
                    onClick={() => run("claimGift", g.giftId)}
                    disabled={!actionsEnabled || !allowed}
                  >
                    Claim
                  </Button>
                  {!allowed && code != null ? (
                    <div className="code-note">
                      {claimSentence(code, g, Boolean(userBlocked))}
                    </div>
                  ) : null}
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
            <p className="shop-note">You haven&apos;t sent any gifts yet.</p>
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
