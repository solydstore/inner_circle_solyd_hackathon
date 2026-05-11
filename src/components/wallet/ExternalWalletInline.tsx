"use client";

import React, { useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { LoadingSpinner } from "./WalletUI";
import { useLang } from "@/i18n";

interface ExternalWalletInlineProps {
  onGotAddress: (address: string) => void;
  onCancel: () => void;
}

export default function ExternalWalletInline({ onGotAddress, onCancel }: ExternalWalletInlineProps) {
  const { t } = useLang();
  const { publicKey, connected, connecting, disconnect, wallet } = useWallet();
  const { setVisible } = useWalletModal();
  const hasOpenedRef = useRef(false);
  const reportedRef = useRef(false);
  // Gate the auto-report effect until we've cleared any stale connection
  // left over from autoConnect — otherwise the user can never switch wallets.
  const [ready, setReady] = useState(false);

  // On mount: if a previous wallet is still connected (autoConnect from
  // localStorage), disconnect it and clear the persisted selection so the
  // wallet picker shows again.
  useEffect(() => {
    if (hasOpenedRef.current) return;
    hasOpenedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        if (connected || wallet) {
          await disconnect();
        }
      } catch {
        // ignore — we still want to open the modal
      }
      try {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem("walletName");
        }
      } catch {
        // ignore
      }
      if (cancelled) return;
      setReady(true);
      setTimeout(() => {
        if (!cancelled) setVisible(true);
      }, 400);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Report address when connected — but only after the cleanup above has
  // finished, so a stale autoConnect doesn't immediately re-confirm.
  useEffect(() => {
    if (!ready) return;
    if (connected && publicKey && !reportedRef.current) {
      reportedRef.current = true;
      onGotAddress(publicKey.toBase58());
    }
  }, [ready, connected, publicKey, onGotAddress]);

  if (connecting) {
    return <LoadingSpinner message={t("wallet.initializing")} />;
  }

  // Not connected - show re-open button + cancel
  if (!connected) {
    return (
      <div style={{ textAlign: "center", padding: "16px 0" }}>
        <p style={{ fontSize: 14, color: "#888", margin: "0 0 16px" }}>
          {t("wallet.external.subtitle")}
        </p>
        <button
          onClick={() => setVisible(true)}
          style={{
            width: "100%", padding: 15, borderRadius: 8, border: "none",
            background: "#111", color: "#fff",
            fontSize: 15, fontWeight: 700, cursor: "pointer", marginBottom: 10,
          }}
        >
          {t("wallet.external.openButton")}
        </button>
        <button
          onClick={onCancel}
          style={{
            width: "100%", padding: 14, borderRadius: 8,
            border: "1px solid #ddd", background: "#fff",
            color: "#888", fontSize: 14, fontWeight: 600, cursor: "pointer",
          }}
        >
          {t("wallet.external.backButton")}
        </button>
      </div>
    );
  }

  // Connected - will auto-report via useEffect
  return <LoadingSpinner message={t("wallet.connected.title")} />;
}