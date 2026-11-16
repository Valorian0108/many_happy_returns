"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

// The doorbell: when a gift addressed to you appears while the app is open, a
// tilted sticker rings once just under the shop sign and links to the inbox.
// It diffs the polled gift ids against the ones it already knows, and the
// hook hands it null until the chain has answered once, so the first load
// never rings and only arrivals do. Muted on the inbox itself, where the
// new row appearing is the notice. One shot, fades on its own, and the
// reduced-motion block zeroes the pop.
export default function Doorbell({ ids, muted }) {
  const known = useRef(null);
  const [ring, setRing] = useState(false);

  useEffect(() => {
    if (!ids) known.current = null;
  }, [ids]);

  useEffect(() => {
    if (!ids) return;
    if (known.current === null) {
      known.current = new Set(ids);
      return;
    }
    const fresh = ids.filter((id) => !known.current.has(id));
    known.current = new Set(ids);
    if (fresh.length > 0 && !muted) setRing(true);
  }, [ids, muted]);

  useEffect(() => {
    if (!ring) return;
    const t = setTimeout(() => setRing(false), 6000);
    return () => clearTimeout(t);
  }, [ring]);

  if (!ring) return null;
  return (
    <Link
      href="/inbox"
      className="doorbell"
      role="status"
      onClick={() => setRing(false)}
    >
      A gift just arrived. Open your inbox.
    </Link>
  );
}
