// The send receipt (decisions 42, 44, 45): the shop's one screenshot moment
// and the reversal of "success is silent" for this flow only. A deadpan paper
// artifact in full v6 dress: monospace, dashed tear lines, square corners, a
// hard diagonal edge, and a barcode of plain bars that encodes nothing, which
// is the joke. No share key, no nudge, no confetti. The header carries the
// app name; if the build is ever renamed, that is the one line to change.
import { Button } from "@/components/ui/button";
import { formatDate, shortAddress } from "@/lib/format";

// Fixed bar widths, ink and gap alternating. Decorative, never data.
const BARS = [
  3, 1, 4, 2, 3, 1, 5, 2, 2, 4, 1, 3, 3, 1, 4, 2, 5, 1, 2, 3, 4, 1, 2, 5,
  3, 1, 2, 4, 1, 3,
];

export default function GiftReceipt({
  amount,
  symbol,
  recipient,
  message,
  wrappedAt,
  onDone,
}) {
  return (
    <div className="receipt" role="status">
      <div className="receipt-tear" aria-hidden="true" />
      <div className="receipt-head">MANY HAPPY RETURNS</div>
      <p className="receipt-thanks">thank you for shopping</p>
      <div className="receipt-line">
        <span>
          {amount} x {symbol}
        </span>
        <span className="receipt-leader" aria-hidden="true" />
        <span>gifted</span>
      </div>
      <p className="receipt-meta">Wrapped on {formatDate(wrappedAt)}.</p>
      <p className="receipt-meta">Pickup for {shortAddress(recipient)}.</p>
      {message ? <p className="receipt-note">&ldquo;{message}&rdquo;</p> : null}
      <div className="receipt-barcode" aria-hidden="true">
        {BARS.map((w, i) => (
          <span
            key={i}
            className={i % 2 === 0 ? "bar-ink" : "bar-gap"}
            style={{ width: `${w * 3}px` }}
          />
        ))}
      </div>
      <div className="receipt-tear" aria-hidden="true" />
      <p className="receipt-fine">Demo stocks. Not real shares.</p>
      <div className="receipt-keys">
        <Button onClick={onDone}>Back to the shelf</Button>
      </div>
    </div>
  );
}
