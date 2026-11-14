// One gift as a row: round medallion, the main block (who, message, dates or
// amount), and a side block the caller fills with a badge and actions.
export default function GiftRow({ stock, addressLine, message, meta, children }) {
  return (
    <div className="gift">
      <div className={`medal ${stock?.medal || ""}`}>{stock?.letter || "?"}</div>
      <div className="gift-main">
        <div className="addr">{addressLine}</div>
        {message ? <div className="msg">{message}</div> : null}
        {meta ? <div className="meta">{meta}</div> : null}
      </div>
      <div className="gift-side">{children}</div>
    </div>
  );
}
