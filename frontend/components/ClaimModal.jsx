import { useEffect, useRef } from "react";

import EnvelopeCard from "@/components/EnvelopeCard";
import { Button } from "@/components/ui/button";
import {
  shortAddress,
  formatDate,
  formatAmount,
  claimSentence,
} from "@/lib/format";

// The claim modal: the room where the envelope opens. It shows the same
// sealed envelope the list shows, says in plain words where the stocks sit
// until they are opened, and carries exactly one acting key. In preview the
// room still opens so the story can be seen, but the key stays greyed out.
// Success closes the room and says nothing: the envelope opening in the list
// behind it is the feedback. A refusal keeps its sentence in here.
export default function ClaimModal({
  gift,
  stock,
  multiplier,
  allowed,
  code,
  userBlocked,
  devView,
  busy,
  refusal,
  onOpenIt,
  onClose,
}) {
  const cardRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    cardRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const canAct = allowed && !devView && !busy;

  return (
    <div
      className="modal-overlay"
      onClick={() => {
        if (!busy) onClose();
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
        <div className="sec-kicker">the moment</div>
        <h2 className="sec-title" id="claim-modal-h">
          Open this gift
        </h2>

        <EnvelopeCard
          stock={stock}
          open={false}
          addressLine={`from ${shortAddress(gift.sender)}`}
          message={gift.message ? `"${gift.message}"` : null}
          meta={`unlocks ${formatDate(gift.unlockDate)} · expires ${formatDate(gift.expiryDate)}`}
        />

        <div className="modal-amount">
          Inside: {formatAmount(gift.amount, multiplier)} {stock?.symbol || ""}
        </div>
        <p className="modal-custody">
          Right now the stocks sit in the shop&apos;s keeping box. Not in your
          wallet and not in the sender&apos;s. When you open the envelope they
          move straight to you.
        </p>

        {!allowed && code != null ? (
          <p className="modal-reason">
            {claimSentence(code, gift, Boolean(userBlocked))}
          </p>
        ) : null}
        {refusal ? <p className="modal-reason">{refusal}</p> : null}
        {devView ? (
          <p className="modal-preview">
            Preview mode. Preview can look but cannot open gifts.
          </p>
        ) : null}

        <div className="modal-keys">
          <Button variant="default" onClick={onOpenIt} disabled={!canAct}>
            {busy ? "Opening" : "Open it"}
          </Button>
          <Button variant="plain" onClick={onClose} disabled={busy}>
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}
