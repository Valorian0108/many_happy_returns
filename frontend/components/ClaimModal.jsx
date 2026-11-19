import { useEffect, useRef, useState } from "react";

import UnwrapBox from "@/components/UnwrapBox";
import { Button } from "@/components/ui/button";
import {
  shortAddress,
  formatDate,
  formatAmount,
  claimSentence,
} from "@/lib/format";

// The claim modal: the room where the gift opens. Before the claim it shows
// the sealed box and nothing else about what is in it: no ticker, no amount.
// One line says where the stocks sit until they are opened, and the room
// carries exactly one acting key. In preview the room still opens so the
// story can be seen, but the key stays greyed out.
//
// Once the claim starts the room becomes the unwrap. claimState drives it:
// pending keeps the box sealed and wobbling for as long as the chain takes,
// confirmed lifts the lid and reveals with the postmark last, and a rejected
// or refused claim settles the box back to sealed with a plain line. The
// whole show after the confirm is under two seconds; a skip key sits in the
// corner while the lid is lifting for people who have seen it before, and
// reduced motion jumps straight to the reveal.
const OPENING_MS = 900;

export default function ClaimModal({
  gift,
  stock,
  multiplier,
  allowed,
  code,
  userBlocked,
  devView,
  claimState = "idle",
  refusal,
  onOpenIt,
  onClose,
}) {
  const cardRef = useRef(null);
  const [stage, setStage] = useState("sealed");

  const pending = claimState === "pending";
  const show = claimState !== "idle";
  const failed = claimState === "failed";

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !pending) onClose();
    };
    window.addEventListener("keydown", onKey);
    cardRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, onClose]);

  // The show: sealed and wobbling while the claim is in flight, then opening
  // into reveal once it lands. Reduced motion skips straight to the reveal.
  useEffect(() => {
    if (claimState === "pending") {
      setStage("sealed");
      return undefined;
    }
    if (claimState === "failed") {
      setStage("sealed");
      return undefined;
    }
    if (claimState === "confirmed") {
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        setStage("reveal");
        return undefined;
      }
      setStage("opening");
      const t = setTimeout(() => setStage("reveal"), OPENING_MS);
      return () => clearTimeout(t);
    }
    setStage("sealed");
    return undefined;
  }, [claimState]);

  const canAct = allowed && !devView && !pending;
  const amount = formatAmount(gift.amount, multiplier);
  const today = formatDate(Math.floor(Date.now() / 1000));

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!pending) onClose();
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="claim-modal-h"
        ref={cardRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {stage === "opening" ? (
          <button type="button" className="modal-skip" onClick={() => setStage("reveal")}>
            skip
          </button>
        ) : null}

        <div className="sec-kicker">the moment</div>
        <h2 className="sec-title" id="claim-modal-h">
          {stage === "reveal" ? "It's yours." : "Open this gift"}
        </h2>

        {show ? (
          <>
            <div className="modal-unwrap">
              <UnwrapBox
                stage={stage}
                pending={pending}
                symbol={stock?.symbol || ""}
                amount={amount}
                note={gift.message || "for you."}
                date={today}
              />
            </div>
            <p
              className={`modal-status${failed ? " bad" : ""}`}
              role="status"
              aria-live="polite"
            >
              {pending
                ? "Opening it on the network. The box waits with you."
                : failed
                  ? (refusal || "Not opened yet. Try again.")
                  : ""}
            </p>
          </>
        ) : (
          <>
            <div className="modal-unwrap">
              <UnwrapBox
                stage="sealed"
                symbol={stock?.symbol || ""}
                amount={amount}
                note={gift.message || "for you."}
                date={today}
              />
            </div>

            <div className="modal-gift-text">
              <p className="modal-amount">Something&apos;s inside.</p>
              <p className="modal-custody">
                Not in either wallet yet. The shop keeps the stocks until you
                open it.
              </p>
              <p className="modal-gift-meta">
                from {shortAddress(gift.sender)} · unlocks{" "}
                {formatDate(gift.unlockDate)} · expires{" "}
                {formatDate(gift.expiryDate)}
              </p>
              {gift.message ? (
                <p className="modal-note">&ldquo;{gift.message}&rdquo;</p>
              ) : null}
            </div>

            {!allowed && code != null ? (
              <p className="modal-reason">
                {claimSentence(code, gift, Boolean(userBlocked))}
              </p>
            ) : null}
          </>
        )}

        {refusal && !show ? <p className="modal-reason">{refusal}</p> : null}

        <div className="modal-keys">
          {!show ? (
            <>
              <Button variant="default" onClick={onOpenIt} disabled={!canAct}>
                Open it
              </Button>
              <Button variant="plain" onClick={onClose}>
                Not now
              </Button>
            </>
          ) : pending ? (
            <Button variant="default" disabled>
              Opening it
            </Button>
          ) : failed ? (
            <>
              <Button variant="default" onClick={onOpenIt} disabled={!allowed || devView}>
                Try again
              </Button>
              <Button variant="plain" onClick={onClose}>
                Not now
              </Button>
            </>
          ) : stage === "reveal" ? (
            <Button variant="default" onClick={onClose}>
              Done
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
