"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useAccount,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
  usePublicClient,
} from "wagmi";
import { decodeErrorResult } from "viem";

import TopBar from "@/components/TopBar";
import NetworkNote from "@/components/NetworkNote";
import GiftReceipt from "@/components/GiftReceipt";
import { Button } from "@/components/ui/button";
import { STOCKS } from "@/lib/tokens";
import { tokenImage } from "@/lib/tokenImages";
import {
  giftEscrowAbi,
  eligibilityGateAbi,
  stockTokenAbi,
} from "@/lib/abi";
import { escrowAddress, gateAddress } from "@/lib/chain";
import useDevView from "@/lib/useDevView";
import useStockBalances from "@/lib/useStockBalances";
import useChainNow from "@/lib/useChainNow";
import {
  formatAmount,
  formatSharesExact,
  parseShares,
  byteLength,
  hasBalance,
  sendSentence,
  formatDate,
} from "@/lib/format";

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const MESSAGE_LIMIT = 280;

function friendlyError() {
  return "That didn't go through. Please try again.";
}

function toIsoDay(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function isoDayIn(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toIsoDay(d);
}

// "YYYY-MM-DD" to local unix seconds at the start of that day.
function dayStart(day) {
  const t = new Date(`${day}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : Math.floor(t / 1000);
}

// Walks a wagmi or viem error for revert data and decodes TransferNotAllowed.
// Anything else returns null and gets the generic sentence.
function refusalCodeFrom(err) {
  let node = err;
  for (let i = 0; i < 4 && node; i++) {
    const data = node.data || node.cause?.data;
    if (typeof data === "string" && data.startsWith("0x")) {
      try {
        const d = decodeErrorResult({ abi: giftEscrowAbi, data });
        if (d.errorName === "TransferNotAllowed") return Number(d.args[0]);
      } catch {
        // not one of ours
      }
    }
    node = node.cause;
  }
  return null;
}

function SendScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();

  const devView = useDevView();
  const viewAddress = devView || address;
  const actionsEnabled = isConnected && !devView;

  const tokenParam = params.get("token") || "";
  const [symbol, setSymbol] = useState(() => {
    const match = STOCKS.find(
      (s) => s.symbol.toLowerCase() === tokenParam.toLowerCase()
    );
    return match ? match.symbol : "";
  });
  const [amount, setAmount] = useState("");
  const [recipient, setRecipient] = useState("");
  const [message, setMessage] = useState("");
  const [unlockDay, setUnlockDay] = useState("");
  const [expiryDay, setExpiryDay] = useState(() => isoDayIn(30));
  const [touched, setTouched] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [refusal, setRefusal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [txHash, setTxHash] = useState(null);
  const [toast, setToast] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const balances = useStockBalances(viewAddress);

  // First held stock becomes the default once balances arrive, unless the
  // shelf sent us here with a stock already chosen.
  useEffect(() => {
    if (symbol === "") {
      const first = STOCKS.find((s) => hasBalance(balances[s.symbol]?.raw));
      if (first) setSymbol(first.symbol);
    }
  }, [balances, symbol]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const stock = STOCKS.find((s) => s.symbol === symbol);
  const bal = stock ? balances[stock.symbol] : null;
  const raw = parseShares(amount, bal?.multiplier);

  // The chain's own clock: the day checks below must judge the dates the
  // same way the chain will when the gift is created.
  const now = useChainNow();
  const unlockStart = unlockDay ? dayStart(unlockDay) : null;
  const unlockTs = unlockStart == null ? 0 : unlockStart > now ? unlockStart : 0;
  const expiryStart = expiryDay ? dayStart(expiryDay) : null;
  const expiryTs = expiryStart == null ? null : expiryStart + 86399;

  const pickerErr =
    stock && !hasBalance(bal?.raw) ? `You have no ${symbol} to send.` : null;
  const amountErr = !amount.trim()
    ? "Enter how many shares, like 2 or 0.5."
    : raw === null
      ? "Use a plain number of shares, like 2 or 0.5."
      : bal && raw > bal.raw
        ? `You have ${formatAmount(bal.raw, bal.multiplier)} ${symbol} to send.`
        : null;
  const recipientErr = !recipient.trim()
    ? "Enter the wallet address of the person you are giving this to."
    : !ADDRESS_RE.test(recipient.trim())
      ? "That doesn't look like a wallet address."
      : null;
  const messageErr =
    byteLength(message) > MESSAGE_LIMIT
      ? `Notes can be up to ${MESSAGE_LIMIT} characters.`
      : null;
  const expiryErr = !expiryDay
    ? "Pick the day the offer ends."
    : expiryTs <= now
      ? "The end day must be in the future."
      : expiryTs <= unlockTs
        ? "The offer must end after it unlocks."
        : null;

  const formValid =
    Boolean(viewAddress) &&
    Boolean(stock) &&
    !pickerErr &&
    !amountErr &&
    !recipientErr &&
    !messageErr &&
    !expiryErr;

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
  const { isSuccess: confirmed } = useWaitForTransactionReceipt({
    hash: txHash || undefined,
  });

  // Gate 16 reversed for this flow only (decision 42): sending is the peak,
  // so the counter prints a receipt instead of redirecting in silence. The
  // snapshot is the form exactly as submitted. Claim success stays silent.
  useEffect(() => {
    if (!confirmed) return;
    setBusy(false);
    setReceipt({
      amount,
      symbol,
      recipient,
      message,
      wrappedAt: Math.floor(Date.now() / 1000),
    });
    setTxHash(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed]);

  const show = (field) => touched[field] || attempted;

  async function submit(e) {
    e.preventDefault();
    setAttempted(true);
    setRefusal(null);
    if (!formValid || busy || !actionsEnabled) return;
    setBusy(true);
    try {
      // Mirror the contract's own check, roles included: on create the user
      // sends, the shop receives and the shop executes.
      const [allowed, code] = await publicClient.readContract({
        address: gateAddress,
        abi: eligibilityGateAbi,
        functionName: "checkTransfer",
        args: [stock.address, viewAddress, escrowAddress, escrowAddress],
      });
      if (!allowed) {
        setRefusal(sendSentence(code, Boolean(userBlocked)));
        setBusy(false);
        return;
      }

      const allowance = await publicClient.readContract({
        address: stock.address,
        abi: stockTokenAbi,
        functionName: "allowance",
        args: [viewAddress, escrowAddress],
      });
      if (allowance < raw) {
        const approveHash = await writeContractAsync({
          address: stock.address,
          abi: stockTokenAbi,
          functionName: "approve",
          args: [escrowAddress, raw],
        });
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      const hash = await writeContractAsync({
        address: escrowAddress,
        abi: giftEscrowAbi,
        functionName: "createGift",
        args: [
          recipient.trim(),
          stock.address,
          raw,
          BigInt(unlockTs),
          BigInt(expiryTs),
          message,
        ],
      });
      setTxHash(hash);
    } catch (err) {
      const code = refusalCodeFrom(err);
      if (code != null) setRefusal(sendSentence(code, Boolean(userBlocked)));
      else setToast({ type: "error", text: friendlyError() });
      setBusy(false);
    }
  }

  const unlockHint = !unlockDay
    ? "Leave empty for straight away."
    : unlockTs === 0
      ? "They can open it straight away."
      : `They can open it on ${formatDate(unlockTs)}.`;

  // The receipt replaces the counter once a send confirms. One key goes home;
  // there is nothing else to do on this screen, on purpose. Every hook has
  // already run above, so this early return is safe.
  if (receipt) {
    return (
      <>
        <TopBar devView={devView} />
        <div className="awning" aria-hidden="true" />
        <main className="wrap">
          <GiftReceipt
            amount={receipt.amount}
            symbol={receipt.symbol}
            recipient={receipt.recipient}
            message={receipt.message}
            wrappedAt={receipt.wrappedAt}
            onDone={() => router.replace("/")}
          />
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar devView={devView} />
      <div className="awning" aria-hidden="true" />
      <NetworkNote />

      <main className="wrap">
        <div className="sec-head">
          <div className="sec-kicker">the counter</div>
          <h1 className="sec-title" id="send-h">
            Send a gift
          </h1>
        </div>

        {!viewAddress ? (
          <p className="shop-note">Connect your wallet to send a gift.</p>
        ) : null}

        <form className="counter" onSubmit={submit} noValidate>
          <fieldset
            className="counter-set"
            disabled={!viewAddress || busy}
            aria-label="Gift details"
          >
            <div className="field">
              <span className="label" id="which-label">
                What are you gifting
              </span>
              <div className="picker" role="group" aria-labelledby="which-label">
                {STOCKS.map((s) => {
                  const held = hasBalance(balances[s.symbol]?.raw);
                  return (
                    <button
                      key={s.symbol}
                      type="button"
                      className="pick"
                      aria-pressed={symbol === s.symbol}
                      disabled={!held}
                      onClick={() => {
                        setSymbol(s.symbol);
                        setRefusal(null);
                      }}
                    >
                      <span className={`medal pick-medal ${s.medal}`}>
                        {tokenImage(s.symbol) ? (
                          <img src={tokenImage(s.symbol)} alt="" aria-hidden="true" />
                        ) : (
                          s.letter
                        )}
                      </span>
                      <span className="pick-sym">{s.symbol}</span>
                    </button>
                  );
                })}
              </div>
              {pickerErr ? <p className="field-error">{pickerErr}</p> : null}
            </div>

            {/* Option B trio: the three short answers share one line, each
                box only as wide as its answer needs. The amount field keeps
                its hint and All of it link, the dates keep theirs. */}
            <div className="counter-row">
              <div className="field field-amount">
                <label className="label" htmlFor="f-amount">
                  How many shares
                </label>
                <input
                  id="f-amount"
                  className="input"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="2"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setRefusal(null);
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, amount: true }))}
                />
                <div className="field-side">
                  <p className="hint">
                    {stock && bal
                      ? `On your shelf: ${formatAmount(bal.raw, bal.multiplier)} ${symbol}.`
                      : ""}
                  </p>
                  <button
                    type="button"
                    className="all-link"
                    disabled={!stock || !hasBalance(bal?.raw)}
                    onClick={() =>
                      setAmount(formatSharesExact(bal.raw, bal.multiplier))
                    }
                  >
                    All of it
                  </button>
                </div>
                {show("amount") && amountErr ? (
                  <p className="field-error">{amountErr}</p>
                ) : null}
              </div>
              <div className="field">
                <label className="label" htmlFor="f-unlock">
                  When can they open it
                </label>
                <input
                  id="f-unlock"
                  type="date"
                  className="input"
                  value={unlockDay}
                  onChange={(e) => setUnlockDay(e.target.value)}
                />
                <p className="hint">{unlockHint}</p>
              </div>
              <div className="field">
                <label className="label" htmlFor="f-expiry">
                  When does the offer end
                </label>
                <input
                  id="f-expiry"
                  type="date"
                  className="input"
                  value={expiryDay}
                  onChange={(e) => {
                    setExpiryDay(e.target.value);
                    setRefusal(null);
                  }}
                  onBlur={() => setTouched((t) => ({ ...t, expiry: true }))}
                />
                <p className="hint">
                  If they don&apos;t grab it, it goes back on the shelf.
                </p>
                {show("expiry") && expiryErr ? (
                  <p className="field-error">{expiryErr}</p>
                ) : null}
              </div>
            </div>

            <div className="field field-who">
              <label className="label" htmlFor="f-recipient">
                Who is this for
              </label>
              <input
                id="f-recipient"
                className="input"
                autoComplete="off"
                spellCheck="false"
                placeholder="Their wallet address, 0x..."
                value={recipient}
                onChange={(e) => {
                  setRecipient(e.target.value);
                  setRefusal(null);
                }}
                onBlur={() => setTouched((t) => ({ ...t, recipient: true }))}
              />
              {show("recipient") && recipientErr ? (
                <p className="field-error">{recipientErr}</p>
              ) : null}
            </div>

            <div className="field">
              <label className="label" htmlFor="f-message">
                Tuck a note inside (optional)
              </label>
              <textarea
                id="f-message"
                className="input"
                rows={4}
                placeholder="280 characters. Choose wisely, or don't, you have 280 characters either way."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, message: true }))}
              />
              <div className="field-side">
                <p className="hint">It travels with the gift.</p>
                <p className="hint">
                  {byteLength(message)} / {MESSAGE_LIMIT}
                </p>
              </div>
              {show("message") && messageErr ? (
                <p className="field-error">{messageErr}</p>
              ) : null}
            </div>

            {refusal ? <div className="code-note">{refusal}</div> : null}

            <div className="counter-submit">
              <Button type="submit" disabled={!formValid || !actionsEnabled}>
                {busy ? "Wrapping..." : "Wrap and send"}
              </Button>
            </div>
          </fieldset>
        </form>
      </main>

      {toast ? (
        <div className="shop-toast" role="status">
          <span
            className="toast-dot"
            style={{ background: "var(--cherry-dark)" }}
            aria-hidden="true"
          />
          <span>{toast.text}</span>
        </div>
      ) : null}
    </>
  );
}

export default function SendPage() {
  return (
    <Suspense fallback={null}>
      <SendScreen />
    </Suspense>
  );
}
