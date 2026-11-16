// One gift as a toy envelope. Sealed while it waits: a flat flap across the
// top with the stock's medallion sitting on the flap tip as the seal, and the
// note tucked under the seal in plain sight, because a note you can never
// read in preview is a note nobody reads. Open once it settles: the flap
// lifts above the card and the state is worn as a tilted postmark. The page
// sets `opening` for a moment when the state flips live, and the flap lifts
// once; reduced motion zeroes it like every other motion in the shop.
import { tokenImage } from "@/lib/tokenImages";

export default function EnvelopeCard({
  stock,
  addressLine,
  message,
  meta,
  open = false,
  opening = false,
  children,
}) {
  const cls = [
    "envelope",
    open ? "is-open" : "is-sealed",
    opening ? "is-opening" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const art = stock ? tokenImage(stock.symbol) : null;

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
      <span className={`medal env-seal ${stock?.medal || ""}`} aria-hidden="true">
        {art ? <img src={art} alt="" /> : stock?.letter || "?"}
      </span>
      <div className="env-main">
        <div className="addr">{addressLine}</div>
        {message ? <div className="msg">{message}</div> : null}
        {meta ? <div className="meta">{meta}</div> : null}
      </div>
      <div className="env-side">{children}</div>
    </div>
  );
}
