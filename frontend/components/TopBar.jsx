"use client";

import { useAccount, useDisconnect } from "wagmi";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/ui/button";
import { shortAddress } from "@/lib/format";

// The top bar: wordmark, a few fixed confetti marks, and the wallet chip.
// When no wallet is connected it is a plain connect key.
export default function TopBar({ devView }) {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const shown = devView || address;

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
    </header>
  );
}
