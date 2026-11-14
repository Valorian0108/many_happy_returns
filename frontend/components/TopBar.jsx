"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useDisconnect } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/ui/button";
import Doorbell from "@/components/Doorbell";
import useIncomingGifts from "@/lib/useIncomingGifts";
import { shortAddress } from "@/lib/format";

// The top bar: shop sign, the page links in the shop voice, a few fixed
// confetti marks, and the wallet chip. The inbox link wears a tilted count
// sticker while gifts wait, and the doorbell lives here so every page hears
// it. When no wallet is connected the chip is a plain connect key.
const LINKS = [
  { href: "/", label: "home" },
  { href: "/send", label: "send a gift" },
  { href: "/inbox", label: "inbox" },
  { href: "/sent", label: "sent" },
];

export default function TopBar({ devView }) {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const pathname = usePathname();
  const shown = devView || address;
  const { ids, incoming } = useIncomingGifts(shown);

  return (
    <header className="shop-header">
      <div className="confetti" aria-hidden="true">
        <i className="c1" />
        <i className="c2" />
        <i className="c3" />
        <i className="c4" />
      </div>
      <div className="wrap topbar">
        <div className="logo">
          Stocks Maxxing
          <span className="logo-star" aria-hidden="true" />
        </div>
        <nav className="shop-nav" aria-label="Shop pages">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={pathname === l.href ? "page" : undefined}
            >
              {l.label}
              {l.href === "/inbox" &&
              incoming.length > 0 &&
              pathname !== "/inbox" ? (
                <span
                  className="count-sticker"
                  aria-label={`${incoming.length} gifts waiting`}
                >
                  {incoming.length}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
        {shown ? (
          <div className="wallet-chip">
            <span>{shortAddress(shown)}</span>
            {isConnected ? (
              <button type="button" className="disconnect" onClick={() => disconnect()}>
                Disconnect
              </button>
            ) : null}
          </div>
        ) : (
          <Button type="button" onClick={() => openConnectModal && openConnectModal()}>
            Connect wallet
          </Button>
        )}
      </div>
      <Doorbell ids={ids} muted={pathname === "/inbox"} />
    </header>
  );
}
