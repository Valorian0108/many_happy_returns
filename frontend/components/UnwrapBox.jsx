// The recipient's unwrap box, drawn in the shop's own language. Three stages:
// sealed (box, ribbon, bow, nothing that names the stock), opening (bow apart,
// lid lifting, the ticker tag swings out), and reveal (lid off, coin rising
// centred, the amount big and labelled beneath it, the note leaning out, the
// postmark stamping last on the coin's corner). Stage-driven and static; the
// claim modal owns the timing, the wobble and the skip control. Same faces
// and shadows as the counter still life, so the box reads as the same shop.
// The postmark date is the day the claim lands. The rising coin is the same
// drawn coin the rest of the shop wears (19 Nov ruling).
import CoinArt from "@/components/CoinArt";

export default function UnwrapBox({
  stage = "sealed",
  pending = false,
  symbol = "NVDAc",
  amount = "2",
  note = "happy birthday.",
  date = "18 nov 2026",
}) {
  return (
    <div
      className={`unwrap unwrap-${stage}${pending ? " unwrap-pending" : ""}`}
      aria-hidden="true"
    >
      <span className="uw-lid">
        <i className="uw-ribbon v" />
        <span className="uw-bow">
          <i className="loop l" />
          <i className="loop r" />
          <i className="knot" />
        </span>
      </span>
      <span className="uw-body">
        <i className="uw-ribbon v" />
        <i className="uw-ribbon h" />
      </span>
      {/* the ticker tag is the spoiler: it only exists once the lid is
          already lifting, never while the box waits sealed */}
      {stage !== "sealed" ? <span className="uw-tag">{symbol}</span> : null}
      <span className="uw-note">{note}</span>
      <span className="uw-coin">
        <CoinArt symbol={symbol} />
      </span>
      <span className="uw-amt">
        <span className="uw-x">×</span> {amount}
      </span>
      <span className="uw-post">
        <b>yours now</b>
        <span>{date}</span>
      </span>
    </div>
  );
}
