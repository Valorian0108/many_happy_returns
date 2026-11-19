// One gift as a toy envelope. Sealed while it waits: a flat flap across the
// top with the stock's coin sitting on the flap tip as the seal, and the
// note tucked under the seal in plain sight, because a note you can never
// read in preview is a note nobody reads. Open once it settles: the flap
// lifts above the card and the state is worn as a tilted postmark. The page
// sets `opening` for a moment when the state flips live, and the flap lifts
// once; reduced motion zeroes it like every other motion in the shop.
// The seal is the same drawn coin everywhere in the shop (19 Nov ruling):
// shelf, envelope, receipt, unwrap. No letter squares left.
import CoinArt from "@/components/CoinArt";

export default function EnvelopeCard({
  stock,
  addressLine,
  message,
  meta,
  open = false,
  opening = false,
  noteHint = null,
  children,
}) {
  const cls = [
    "envelope",
    open ? "is-open" : "is-sealed",
    opening ? "is-opening" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls}>
      <span className="env-flap" aria-hidden="true">
        <svg viewBox="0 0 100 44" preserveAspectRatio="none">
          <path
            d="M0 0 L50 44 L100 0"
            fill="var(--flap-fill)"
            stroke="var(--ink)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </span>
      <span className="medal env-seal env-coin" aria-hidden="true">
        <CoinArt symbol={stock?.symbol} />
      </span>
      <div className="env-main">
        <div className="addr">{addressLine}</div>
        {message ? (
          <div className="msg">{message}</div>
        ) : noteHint ? (
          <div className="msg msg-hint">{noteHint}</div>
        ) : null}
        {meta ? <div className="meta">{meta}</div> : null}
      </div>
      <div className="env-side">{children}</div>
    </div>
  );
}
