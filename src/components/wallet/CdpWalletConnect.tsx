"use client";

import React, { useEffect, useRef } from "react";
import {
  useIsSignedIn,
  useIsInitialized,
  useSignOut,
  useSolanaAddress,
} from "@coinbase/cdp-hooks";
import { AuthButton } from "@coinbase/cdp-react/components/AuthButton";
import { LoadingSpinner } from "./WalletUI";

interface CdpWalletConnectProps {
  onConnected: (address: string) => void;
  onCancel: () => void;
}

export default function CdpWalletConnect({ onConnected, onCancel }: CdpWalletConnectProps) {
  const { isInitialized } = useIsInitialized();
  const { isSignedIn } = useIsSignedIn();
  const { signOut } = useSignOut();
  const { solanaAddress } = useSolanaAddress();
  const autoClickedRef = useRef(false);

  // Auto-click the AuthButton to open the modal immediately
  useEffect(() => {
    if (isInitialized && !isSignedIn && !autoClickedRef.current) {
      autoClickedRef.current = true;
      // Find and click the CDP auth button after a brief mount delay
      const timer = setTimeout(() => {
        const btn = document.querySelector("[data-testid='cdp-auth-btn'] button, .cdp-auth-auto-trigger button");
        if (btn instanceof HTMLElement) {
          btn.click();
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isInitialized, isSignedIn]);

  // SDK not ready yet
  if (!isInitialized) {
    return <LoadingSpinner message="Initializing wallet..." />;
  }

  // Signed in with Solana address — show confirmation
  if (isSignedIn && solanaAddress) {
    return (
      <div className="cdpConnected">
        <style>{cdpStyles}</style>

        <div className="walletInfo">
          <div className="walletLabel">Your Solana Wallet</div>
          <div className="walletAddress">
            {solanaAddress.slice(0, 6)}...{solanaAddress.slice(-4)}
          </div>
        </div>

        <button
          className="secondaryButton"
          onClick={async () => {
            autoClickedRef.current = false;
            await signOut();
          }}
        >
          Use a different wallet
        </button>

        <button
          className="connectButton"
          onClick={() => onConnected(solanaAddress)}
        >
          Use this wallet
        </button>
      </div>
    );
  }

  // Signed in but Solana address still loading
  if (isSignedIn && !solanaAddress) {
    return <LoadingSpinner message="Loading Solana wallet..." />;
  }

  // Not signed in — render AuthButton directly (it opens the modal)
  return (
    <div className="cdpAuth">
      <style>{cdpStyles}</style>
      <div className="cdp-auth-auto-trigger">
        <AuthButton />
      </div>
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

const cdpStyles = `
  .cdpAuth {
    padding: 8px 0;
    text-align: center;
  }
  .cdp-auth-auto-trigger {
    display: flex;
    justify-content: center;
    margin-bottom: 8px;
  }
  .cdpConnected {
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