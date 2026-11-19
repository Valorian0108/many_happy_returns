// One gift as a row: the stock's drawn coin (the same one everywhere in the
// shop, 19 Nov ruling), the main block (who, message, dates or amount), and
// a side block the caller fills with a badge and actions.
import CoinArt from "@/components/CoinArt";

export default function GiftRow({ stock, addressLine, message, meta, children }) {
  return (
    <div className="gift">
      <div className="medal medal-coin" aria-hidden="true">
        <CoinArt symbol={stock?.symbol} />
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
