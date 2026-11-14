"use client";

import { useAccount } from "wagmi";

// The one approved exception to the plain-language rule: a wrong-network
// prompt must name the network, because the person cannot act without it.
// Renders nothing when the connected chain is one we work on.
const SUPPORTED = [31337, 84532];

export default function NetworkNote() {
  const { isConnected, chain } = useAccount();
  if (!isConnected || !chain || SUPPORTED.includes(chain.id)) return null;
  return (
    <div className="wrap">
      <p className="shop-note" role="status">
        You are on {chain.name}. Switch to Base Sepolia to keep going.
      </p>
    </div>
  );
}
