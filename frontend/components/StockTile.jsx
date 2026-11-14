import Link from "next/link";
import { Button } from "@/components/ui/button";

// One stock on the shelf: round medallion, symbol, amount, and a Send key.
// The medallion is the slot the Phase 5 character art will fill.
export default function StockTile({ stock, amountLabel, canSend }) {
  return (
    <div className="tile">
      <div className={`medal ${stock.medal}`}>{stock.letter}</div>
      <div className="symbol">{stock.symbol}</div>
      <div className="amount">{amountLabel}</div>
      {canSend ? (
        <Button asChild size="wide">
          <Link href={`/send?token=${stock.symbol}`}>Send</Link>
        </Button>
      ) : (
        <Button size="wide" disabled>
          Send
        </Button>
      )}
    </div>
  );
}
