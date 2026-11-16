// One gift as a row: round medallion, the main block (who, message, dates or
// amount), and a side block the caller fills with a badge and actions.
import { tokenImage } from "@/lib/tokenImages";

export default function GiftRow({ stock, addressLine, message, meta, children }) {
  const art = stock ? tokenImage(stock.symbol) : null;
  return (
    <div className="gift">
      <div className={`medal ${stock?.medal || ""}`}>
        {art ? <img src={art} alt="" aria-hidden="true" /> : stock?.letter || "?"}
      </div>
      <div className="gift-main">
        <div className="addr">{addressLine}</div>
        {message ? <div className="msg">{message}</div> : null}
        {meta ? <div className="meta">{meta}</div> : null}
      </div>
      <div className="gift-side">{children}</div>
    </div>
  );
}
