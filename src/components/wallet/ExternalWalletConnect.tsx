"use client";

import React, { useEffect, useRef, useCallback } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { LoadingSpinner } from "./WalletUI";

interface ExternalWalletConnectProps {
  onConnected: (address: string) => void;
  onCancel: () => void;
}

export default function ExternalWalletConnect({ onConnected, onCancel }: ExternalWalletConnectProps) {
  const { publicKey, connected, connecting, disconnect } = useWallet();
  const { setVisible } = useWalletModal();
  const hasOpenedRef = useRef(false);

  // Auto-open the wallet modal once on mount
  useEffect(() => {
    if (!hasOpenedRef.current && !connected && !connecting) {
      hasOpenedRef.current = true;
      const timer = setTimeout(() => {
        setVisible(true);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, []); // Only on mount

  const handleOpenModal = useCallback(() => {
    setVisible(true);
  }, [setVisible]);

  // Connecting state
  if (connecting) {
    return <LoadingSpinner message="Connecting wallet..." />;
  }

  // Connected — show address + confirm buttons
  if (connected && publicKey) {
    const address = publicKey.toBase58();

    return (
      <div className="extConnected">
        <style>{extStyles}</style>

        <div className="walletInfo">
          <div className="walletLabel">Your Solana Wallet</div>
          <div className="walletAddress">
            {address.slice(0, 6)}...{address.slice(-4)}
          </div>
        </div>

        <button
          className="secondaryButton"
          onClick={async () => {
            hasOpenedRef.current = false;
            await disconnect();
          }}
        >
          Use a different wallet
        </button>

        <button
          className="connectButton"
          onClick={() => onConnected(address)}
        >
          Use this wallet
        </button>
      </div>
    );
  }

  // Not connected — show button to open wallet modal
  return (
    <div className="extAuth">
      <style>{extStyles}</style>
      <p className="extLabel">Connect your external Solana wallet</p>
      <p className="extSub">Phantom, Solflare, Backpack, and other installed wallets will appear automatically.</p>

      <button
        className="connectButton"
        onClick={handleOpenModal}
      >
        Select Wallet
      </button>

      <button
        className="secondaryButton"
        onClick={onCancel}
        style={{ marginTop: 12 }}
      >
        Back
      </button>
    </div>
  );
}

const extStyles = `
  .extAuth {
    padding: 8px 0;
    text-align: center;
  }
  .extLabel {
    font-size: 14px;
    opacity: 0.6;
    margin: 0 0 6px;
    text-align: center;
  }
  .extSub {
    font-size: 12px;
    opacity: 0.35;
    margin: 0 0 20px;
    text-align: center;
  }
  .extConnected {
    padding: 8px 0;
  }

  .walletInfo {
    background: rgba(0,0,0,.3);
    border: 1px solid rgba(255,255,255,.08);
    border-radius: 14px;
    padding: 16px;
    margin-bottom: 16px;
  }
  .walletLabel {
    font-size: 12px;
    opacity: 0.5;
    margin-bottom: 4px;
  }
  .walletAddress {
    font-family: monospace;
    font-size: 14px;
    color: rgba(139,92,246,1);
  }

  .secondaryButton {
    width: 100%;
    padding: 14px;
    border-radius: 14px;
    border: 1px solid rgba(255,255,255,.1);
    background: rgba(255,255,255,.05);
    color: rgba(255,255,255,.7);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    margin-bottom: 0;
    transition: background 0.15s;
  }
  .secondaryButton:hover {
    background: rgba(255,255,255,.08);
  }

  .connectButton {
    width: 100%;
    padding: 16px;
    border-radius: 14px;
    border: none;
    background: linear-gradient(135deg, rgba(139,92,246,1), rgba(109,40,217,1));
    color: white;
    font-size: 16px;
    font-weight: 700;
    cursor: pointer;
    transition: transform 0.15s, box-shadow 0.15s;
  }
  .connectButton:hover {
    transform: translateY(-1px);
    box-shadow: 0 10px 30px rgba(139,92,246,.3);
  }
  .connectButton:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }
`;