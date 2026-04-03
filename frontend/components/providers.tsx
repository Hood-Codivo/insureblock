"use client";

import { useMemo } from "react";
import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  const endpoint =
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";

  const wallets = useMemo(
    () => [
      new SolflareWalletAdapter({
        network:
          process.env.NEXT_PUBLIC_SOLANA_NETWORK === "mainnet-beta"
            ? WalletAdapterNetwork.Mainnet
            : WalletAdapterNetwork.Devnet
      })
    ],
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          {children}
          <Toaster richColors position="top-right" />
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
