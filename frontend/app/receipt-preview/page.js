"use client";

// TEMPORARY preview page, deleted after approval, same pattern as
// button-preview.html. Renders the real GiftReceipt component with sample
// data so the receipt can be judged without sending a real gift.
import GiftReceipt from "@/components/GiftReceipt";

export default function ReceiptPreview() {
  return (
    <main className="wrap" style={{ paddingTop: 48 }}>
      <GiftReceipt
        amount="2"
        symbol="MSTRc"
        recipient="0xA0fc3a45b436B3a370c1cA75D91D95C4895B7329"
        message="happy early birthday. open it on the day."
        wrappedAt={Math.floor(Date.now() / 1000)}
        onDone={() => {}}
      />
    </main>
  );
}
