"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useDisconnect } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";

import Doorbell from "@/components/Doorbell";
import useIncomingGifts from "@/lib/useIncomingGifts";
import { shortAddress } from "@/lib/format";

// The Home header: the sign hangs from two wires, the page links are pinned
// tags, the wallet is a small tag under them. Same links and same live count
// as the other pages' top bar, so nothing about navigation changes; only the
// furniture does. The doorbell hangs here too, so Home still rings.
const LINKS = [
  { href: "/", label: "home" },
  { href: "/send", label: "send a gift" },
  { href: "/inbox", label: "inbox" },
  { href: "/sent", label: "sent" },
];

export default function HomeHeader({ devView }) {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const pathname = usePathname();
  const shown = devView || address;
  const { ids, incoming } = useIncomingGifts(shown);

  return (
    <header className="home-header">
      <div className="home-plate-wrap">
        <span className="home-wire l" aria-hidden="true" />
        <span className="home-wire r" aria-hidden="true" />
        <div className="home-plate">
          <div className="home-brand">
            <span className="home-star" aria-hidden="true" />
            STOCKS MAXXING
          </div>
          <div className="home-brand-sub">the gift shop</div>
        </div>
      </div>

      <div className="home-right">
        <nav className="home-nav" aria-label="Shop pages">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={pathname === l.href ? "on" : undefined}
              aria-current={pathname === l.href ? "page" : undefined}
            >
              {l.label}
              {l.href === "/inbox" &&
              incoming.length > 0 &&
              pathname !== "/inbox" ? (
                <span
                  className="home-count"
                  aria-label={`${incoming.length} gifts waiting`}
                >
                  {incoming.length}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="home-wallet-row">
          {shown ? (
            <>
              <div className="home-wallet">
                <i aria-hidden="true" />
                {shortAddress(shown)}
              </div>
              {isConnected ? (
                <button
                  type="button"
                  className="home-disconnect"
                  onClick={() => disconnect()}
                >
                  disconnect
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="home-connect"
              onClick={() => openConnectModal && openConnectModal()}
            >
              connect wallet
            </button>
          )}
        </div>
      </div>

      <Doorbell ids={ids} muted={pathname === "/inbox"} />
    </header>
  );
}
