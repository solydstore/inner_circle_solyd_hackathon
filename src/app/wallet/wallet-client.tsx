"use client";

import React, { Suspense, useState, useCallback, Fragment } from "react";

function renderInlineMd(text: string) {
  if (!text) return null;
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(<Fragment key={`t${i++}`}>{text.slice(last, m.index)}</Fragment>);
    parts.push(
      <a key={`a${i++}`} href={m[2]} target="_blank" rel="noopener noreferrer" className="choose-info-link">
        {m[1]}
      </a>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<Fragment key={`t${i++}`}>{text.slice(last)}</Fragment>);
  return parts;
}
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { WalletPageLayout, LoadingSpinner, WalletSuccessScreen } from "@/components/wallet/WalletUI";
import { storeWalletSession, getWalletSession, WALLET_CONFIG } from "@/lib/wallet-config";
import { useLang } from "@/i18n";

const CdpProvider = dynamic(() => import("@/components/wallet/CdpProvider"), { ssr: false });
const CdpWalletInline = dynamic<{ onGotAddress: (address: string) => void; onCancel: () => void }>(
  () => import("@/components/wallet/CpdWalletInline"),
  { ssr: false }
);
const SolanaWalletProvider = dynamic(() => import("@/components/wallet/SolanaWalletProvider"), { ssr: false });
const ExternalWalletInline = dynamic<{ onGotAddress: (address: string) => void; onCancel: () => void }>(
  () => import("@/components/wallet/ExternalWalletInline"),
  { ssr: false }
);

type WalletMode = "choose" | "cdp-pending" | "external-pending" | "connected";

function WalletConnectContent() {
  const { t } = useLang();
  const searchParams = useSearchParams();

  const customerIdFromUrl = searchParams.get("customer_id");
  const { customerId: customerIdFromSession } = getWalletSession();
  const customerId = customerIdFromUrl || customerIdFromSession;

  const rawReturn = searchParams.get("return") || WALLET_CONFIG.routes.vip;
  const returnPath = rawReturn.startsWith("/") && !rawReturn.startsWith("//") ? rawReturn : WALLET_CONFIG.routes.vip;

  const [mode, setMode] = useState<WalletMode>("choose");
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (customerIdFromUrl) {
    storeWalletSession(customerIdFromUrl, "cdp");
  }

  const handleGotAddress = useCallback((address: string) => {
    setConnectedAddress(address);
    setMode("connected");
  }, []);

  // Save wallet -> redirect to /?wallet_saved=1 (onboarding step 3)
  const handleConfirm = useCallback(async () => {
    if (!connectedAddress) return;
    setSaving(true);
    setError(null);

    try {
      if (customerId) {
        const response = await fetch("/api/solyd/wallet/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerId,
            walletAddress: connectedAddress,
            walletSource: "external",
          }),
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.error || t("wallet.error.saveFailed"));
      }

      setTimeout(() => {
        window.location.href = "/?wallet_saved=1";
      }, 1200);
    } catch (e: any) {
      setError(e.message || t("wallet.error.saveFailed"));
      setSaving(false);
    }
  }, [connectedAddress, customerId, t]);

  const handleUseDifferent = useCallback(() => {
    setConnectedAddress(null);
    setError(null);
    setMode("choose");
  }, []);

  const handleCancel = useCallback(() => {
    window.location.href = returnPath;
  }, [returnPath]);

  // Saving/redirect screen
  if (saving && connectedAddress) {
    return <WalletSuccessScreen address={connectedAddress} />;
  }

  // Connected - confirmation page
  if (mode === "connected" && connectedAddress) {
    return (
      <WalletPageLayout subtitle={t("wallet.connected.title")}>
        <style>{confirmStyles}</style>
        <div className="wc-confirm">
          <div className="wc-check">✓</div>
          <div className="wc-addr-box">
            <div className="wc-addr-label">{t("wallet.connected.fieldTitle")}</div>
            <div className="wc-addr">{connectedAddress}</div>
          </div>

          {error && <p className="wc-error">{error}</p>}

          <button className="wc-btn-primary" onClick={handleConfirm}>
            {t("wallet.connected.useButton")}
          </button>
          <button className="wc-btn-secondary" onClick={handleUseDifferent}>
            {t("wallet.connected.changeButton")}
          </button>
        </div>
      </WalletPageLayout>
    );
  }

  // Error screen
  if (error) {
    return (
      <WalletPageLayout subtitle={t("wallet.external.title")}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: "rgba(239,68,68,.08)", border: "2px solid rgba(239,68,68,.2)", color: "rgba(239,68,68,1)", fontSize: 24, fontWeight: "bold", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>!</div>
          <p style={{ color: "rgba(239,68,68,.9)", marginBottom: 24, fontSize: 14 }}>{error}</p>
          <button
            style={{ padding: "14px 32px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", color: "#111", fontWeight: 600, cursor: "pointer", marginRight: 12 }}
            onClick={() => { setError(null); setMode("choose"); }}
          >
            {t("wallet.external.backButton")}
          </button>
          <button
            style={{ padding: "14px 32px", borderRadius: 8, border: "1px solid #E4E4E7", background: "transparent", color: "#888", fontWeight: 600, cursor: "pointer" }}
            onClick={() => { window.location.href = returnPath; }}
          >
            {t("wallet.cancel")}
          </button>
        </div>
      </WalletPageLayout>
    );
  }

  // Choose screen
  return (
    <WalletPageLayout subtitle={t("wallet.choose.subtitle")}>
      <style>{chooseStyles}</style>
      <div className="choose-wrapper">
        {(mode === "cdp-pending") && (
          <CdpProvider>
            <CdpWalletInline
              onGotAddress={handleGotAddress}
              onCancel={() => setMode("choose")}
            />
          </CdpProvider>
        )}

        {(mode === "external-pending") && (
          <SolanaWalletProvider>
            <ExternalWalletInline
              onGotAddress={handleGotAddress}
              onCancel={() => setMode("choose")}
            />
          </SolanaWalletProvider>
        )}

        {mode === "choose" && (
          <>
            <button className="choose-btn choose-btn-primary" onClick={() => setMode("cdp-pending")}>
              <span className="choose-btn-title">{t("wallet.newWallet.title")}</span>
              <span className="choose-btn-desc">{t("wallet.newWallet.desc")}</span>
            </button>

            <div className="choose-divider">
              <span className="choose-divider-line" />
              <span className="choose-divider-text">or</span>
              <span className="choose-divider-line" />
            </div>

            <button className="choose-btn choose-btn-secondary" onClick={() => setMode("external-pending")}>
              <span className="choose-btn-title">{t("wallet.existingWallet.title")}</span>
              <span className="choose-btn-desc">{t("wallet.existingWallet.desc")}</span>
            </button>

            <button className="choose-cancel" onClick={handleCancel}>
              {t("wallet.cancel")}
            </button>

            <p className="choose-info">{renderInlineMd(t("wallet.choose.info"))}</p>
          </>
        )}
      </div>
    </WalletPageLayout>
  );
}

export default function WalletClient() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <LoadingSpinner message="Loading..." />
        </div>
      }
    >
      <WalletConnectContent />
    </Suspense>
  );
}

const confirmStyles = `
  .wc-confirm { text-align:center;padding:8px 0; }
  .wc-check { width:60px;height:60px;border-radius:50%;background:rgba(34,197,94,.08);border:2px solid rgba(34,197,94,.2);color:rgba(34,197,94,1);font-size:28px;display:flex;align-items:center;justify-content:center;margin:0 auto 20px; }
  .wc-addr-box { background:#fff;border:1px solid #E4E4E7;border-radius:10px;padding:16px;margin-bottom:20px; }
  .wc-addr-label { font-size:11px;color:#999;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.05em; }
  .wc-addr { font-family:monospace;font-size:13px;color:#7c3aed;word-break:break-all;line-height:1.5; }
  .wc-error { color:rgba(239,68,68,.9);font-size:13px;margin:0 0 12px; }
  .wc-btn-primary { width:100%;padding:15px;border-radius:8px;border:none;background:#111;color:#fff;font-size:15px;font-weight:700;cursor:pointer;margin-bottom:10px;transition:background 0.15s; }
  .wc-btn-primary:hover { background:#222; }
  .wc-btn-secondary { width:100%;padding:14px;border-radius:8px;border:1px solid #ddd;background:#fff;color:#888;font-size:14px;font-weight:600;cursor:pointer; }
  .wc-btn-secondary:hover { background:#f5f5f5; }
`;

const chooseStyles = `
  .choose-wrapper { display:flex;flex-direction:column;gap:0; }
  .choose-btn { width:100%;padding:20px;border-radius:10px;border:none;cursor:pointer;text-align:left;display:flex;flex-direction:column;gap:4px;transition:transform 0.15s,box-shadow 0.15s; }
  .choose-btn:hover { transform:translateY(-1px); }
  .choose-btn-primary { background:#111;color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.1); }
  .choose-btn-primary:hover { box-shadow:0 6px 24px rgba(0,0,0,.15); }
  .choose-btn-secondary { background:#fff;border:1px solid #ddd;color:#111; }
  .choose-btn-secondary:hover { border-color:#bbb;box-shadow:0 2px 12px rgba(0,0,0,.05); }
  .choose-btn-title { font-size:15px;font-weight:700; }
  .choose-btn-desc { font-size:12px;opacity:0.5;font-weight:400; }
  .choose-divider { display:flex;align-items:center;gap:12px;padding:16px 0; }
  .choose-divider-line { flex:1;height:1px;background:#E4E4E7; }
  .choose-divider-text { font-size:11px;color:#bbb;font-weight:600;text-transform:uppercase;letter-spacing:0.06em; }
  .choose-cancel { width:100%;padding:14px;margin-top:12px;border-radius:8px;border:1px solid #E4E4E7;background:transparent;color:#999;font-size:14px;font-weight:600;cursor:pointer; }
  .choose-cancel:hover { border-color:#ccc;color:#666; }
  .choose-info { font-size:11.5px;line-height:1.5;color:#aaa;margin:18px 0 0;text-align:center; }
  .choose-info-link { color:#777;text-decoration:underline;text-underline-offset:2px; }
  .choose-info-link:hover { color:#444; }
`;