"use client";

import { useState } from "react";
import "@rainbow-me/rainbowkit/styles.css";
import { getDefaultConfig, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { baseSepolia, hardhat } from "wagmi/chains";

const config = getDefaultConfig({
  appName: "Stocks Maxxing",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "local-dev-only",
  chains: [hardhat, baseSepolia],
  ssr: true,
});

export default function Providers({ children }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider modalSize="compact">{children}</RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
