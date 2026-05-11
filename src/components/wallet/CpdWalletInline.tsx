"use client";

import React, { useEffect, useRef } from "react";
import {
  useIsSignedIn,
  useIsInitialized,
  useSolanaAddress,
} from "@coinbase/cdp-hooks";
import { AuthButton } from "@coinbase/cdp-react/components/AuthButton";
import { LoadingSpinner } from "./WalletUI";
import { useLang } from "@/i18n";

interface CdpWalletInlineProps {
  onGotAddress: (address: string) => void;
  onCancel: () => void;
}

export default function CdpWalletInline({ onGotAddress, onCancel }: CdpWalletInlineProps) {
  const { t } = useLang();
  const { isInitialized } = useIsInitialized();
  const { isSignedIn } = useIsSignedIn();
  const { solanaAddress } = useSolanaAddress();
  const autoClickedRef = useRef(false);
  const reportedRef = useRef(false);

  // Auto-click the AuthButton to open modal immediately
  useEffect(() => {
    if (isInitialized && !isSignedIn && !autoClickedRef.current) {
      autoClickedRef.current = true;
      const timer = setTimeout(() => {
        const btn = document.querySelector(".cdp-inline-trigger button");
        if (btn instanceof HTMLElement) {
          btn.click();
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [isInitialized, isSignedIn]);

  // Once we have a Solana address, report it back
  useEffect(() => {
    if (isSignedIn && solanaAddress && !reportedRef.current) {
      reportedRef.current = true;
      onGotAddress(solanaAddress);
    }
  }, [isSignedIn, solanaAddress, onGotAddress]);

  if (!isInitialized) {
    return <LoadingSpinner message={t("wallet.initializing")} />;
  }

  if (isSignedIn && !solanaAddress) {
    return <LoadingSpinner message={t("wallet.initializing")} />;
  }

  // Show the AuthButton (it opens the CDP sign-in modal)
  if (!isSignedIn) {
    return (
      <div style={{ textAlign: "center", padding: "16px 0" }}>
        <div className="cdp-inline-trigger" style={{ display: "flex", justifyContent: "center" }}>
          <AuthButton />
        </div>
        <button
          onClick={onCancel}
          style={{
            marginTop: 16, width: "100%", padding: 14, borderRadius: 8,
            border: "1px solid #ddd", background: "#fff",
            color: "#888", fontSize: 14, fontWeight: 600, cursor: "pointer",
          }}
        >
          {t("wallet.external.backButton")}
        </button>
      </div>
    );
  }

  // Already signed in with address - will auto-report via useEffect
  return <LoadingSpinner message={t("wallet.initializing")} />;
}