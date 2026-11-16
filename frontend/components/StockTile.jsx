import Link from "next/link";
import { Button } from "@/components/ui/button";
import { tokenImage } from "@/lib/tokenImages";

// One stock on the shelf: round medallion, symbol, amount, and a Send key,
// standing on its own little board. The rank prop carries the size step the
// shelf assigns by holding, biggest first, so no two tiles look like clones
// unless their holdings tie. The medallion carries the Phase 5 character art
// through lib/tokenImages, falling back to the letter for unknown tokens.
export default function StockTile({ stock, amountLabel, canSend, rank = 2 }) {
  const art = tokenImage(stock.symbol);
  return (
    <div className="shelf-slot">
      <div className={`tile r${rank}`}>
        <div className={`medal ${stock.medal}`}>
          {art ? <img src={art} alt="" aria-hidden="true" /> : stock.letter}
        </div>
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
    </div>
  );
}
