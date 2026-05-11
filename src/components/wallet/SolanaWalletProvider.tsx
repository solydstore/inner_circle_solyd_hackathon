"use client";

import React, { useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";

// Default styles for the wallet modal
import "@solana/wallet-adapter-react-ui/styles.css";

interface SolanaWalletProviderProps {
  children: React.ReactNode;
}

export default function SolanaWalletProvider({ children }: SolanaWalletProviderProps) {
  const endpoint = useMemo(
    () => process.env.NEXT_PUBLIC_HELIUS_RPC_URL || "https://api.mainnet-beta.solana.com",
    []
  );

  // Wallet Standard auto-discovers installed wallets
  const wallets = useMemo(() => [], []);

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          {/* Light mode overrides for the Solana wallet modal */}
          <style>{lightModeOverrides}</style>
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

const lightModeOverrides = `
  .wallet-adapter-modal-wrapper {
    background: #ffffff !important;
    color: #111 !important;
    box-shadow: 0 20px 60px rgba(0,0,0,0.15) !important;
  }
  .wallet-adapter-modal-title {
    color: #111 !important;
  }
  .wallet-adapter-modal-list li {
    background: transparent !important;
  }
  .wallet-adapter-button {
    background: #f5f5f5 !important;
    color: #111 !important;
    border: 1px solid #e5e5e5 !important;
  }
  .wallet-adapter-button:hover {
    background: #eee !important;
  }
  .wallet-adapter-modal-list .wallet-adapter-button {
    background: transparent !important;
    border: none !important;
    color: #111 !important;
  }
  .wallet-adapter-modal-list .wallet-adapter-button:hover {
    background: #f5f5f5 !important;
  }
  .wallet-adapter-modal-button-close {
    background: #f0f0f0 !important;
    color: #666 !important;
  }
  .wallet-adapter-modal-button-close:hover {
    background: #e5e5e5 !important;
  }
  .wallet-adapter-modal-button-close svg {
    fill: #666 !important;
  }
  .wallet-adapter-modal-middle {
    background: transparent !important;
  }
  .wallet-adapter-modal-middle-button {
    color: #666 !important;
  }
  .wallet-adapter-modal-overlay {
    background: rgba(0,0,0,0.4) !important;
  }
  .wallet-adapter-collapse {
    background: transparent !important;
  }
`;