"use client";

import { useState } from "react";
import "@rainbow-me/rainbowkit/styles.css";
import { getDefaultConfig, RainbowKitProvider, lightTheme } from "@rainbow-me/rainbowkit";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http } from "viem";
import { baseSepolia, hardhat } from "wagmi/chains";

// The active address set is chosen by `npm run env:local` / `npm run env:sepolia`,
// which swaps .env.local between the two committed sets in frontend/env/.
// NEXT_PUBLIC_CHAIN narrows the wallet's network list to match those addresses:
// a Sepolia build offers only Base Sepolia, local development keeps Hardhat too.
const isSepolia = process.env.NEXT_PUBLIC_CHAIN === "sepolia";
const chains = isSepolia ? [baseSepolia] : [hardhat, baseSepolia];

// Optional custom RPC, used when the public endpoint is not enough (Vercel).
const sepoliaRpcUrl = process.env.NEXT_PUBLIC_BASE_RPC_URL;

const config = getDefaultConfig({
  appName: "Many Happy Returns",
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "local-dev-only",
  chains,
  ...(sepoliaRpcUrl
    ? { transports: { [baseSepolia.id]: http(sepoliaRpcUrl) } }
    : {}),
  ssr: true,
});

// The connect dialog is ours (phase 4 ruling), so it wears the shop's design
// tokens: surface background, ink text, orange accent (v6, decision 44),
// field-coloured hovers, Nunito body, smallest radius for the brutalist
// dress. Wallet-owned confirmation screens are never ours to theme.
// Contrast follows the measured pairs: ink on surface, ink-soft on surface
// 5.8:1, ink on orange 5.2:1, all above the 4.5:1 floor.
const base = lightTheme({
  accentColor: "#ff6700", // orange
  accentColorForeground: "#33221d", // ink
  borderRadius: "small",
  fontStack: "rounded",
  overlayBlur: "small",
});

const shopTheme = {
  ...base,
  colors: {
    ...base.colors,
    modalBackground: "#fffaf3", // surface
    modalBorder: "rgba(51, 34, 29, 0.14)", // ink wash
    modalBackdrop: "rgba(51, 34, 29, 0.45)",
    modalText: "#33221d", // ink
    modalTextSecondary: "#7a5c4d", // ink-soft, 5.8:1 on surface
    modalTextDim: "#7a5c4d",
    closeButton: "#33221d",
    closeButtonBackground: "#fcd9b8", // field
    connectButtonBackground: "#fffaf3",
    connectButtonInnerBackground: "#fcd9b8",
    connectButtonBackgroundError: "#e4572e", // cherry
    connectButtonText: "#33221d",
    connectButtonTextError: "#fffaf3",
    profileAction: "#fcd9b8",
    profileActionHover: "rgba(252, 217, 184, 0.7)",
    profileForeground: "#33221d",
    actionButtonSecondaryBackground: "#fcd9b8",
    selectedOptionBorder: "#ff6700", // orange
    menuItemBackground: "#fcd9b8",
    generalBorder: "rgba(51, 34, 29, 0.14)",
    generalBorderDim: "rgba(51, 34, 29, 0.08)",
    error: "#e4572e",
  },
  fonts: {
    ...base.fonts,
    body: "'Nunito', 'Fredoka', system-ui, sans-serif",
  },
};

export default function Providers({ children }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider modalSize="compact" theme={shopTheme}>
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
