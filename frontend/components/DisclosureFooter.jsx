"use client";

import { usePathname } from "next/navigation";

// The locked disclosure line, now the user's own single sentence (decision
// 45): flat truth, and true. Home draws it inside its own floor band, so the
// shared footer stands down there to keep the line from appearing twice.
export default function DisclosureFooter() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <footer className="site-foot mt-16 pb-8 text-center text-[13px] font-bold text-[var(--ink-soft)]">
      <p>
        These are demo stocks. They have never been worth anything and never
        will be.
      </p>
    </footer>
  );
}
