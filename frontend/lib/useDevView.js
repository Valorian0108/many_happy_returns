"use client";

import { useEffect, useState } from "react";

// Dev-only inspection: read the page as a given address without a wallet, so
// a screenshot or a look needs no extension. Never active in production.
export default function useDevView() {
  const [devView, setDevView] = useState(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      const p = new URLSearchParams(window.location.search).get("as");
      if (p && /^0x[0-9a-fA-F]{40}$/.test(p)) setDevView(p);
    }
  }, []);
  return devView;
}
