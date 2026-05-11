"use client";

import React from "react";
import { useLang } from "@/i18n";

interface WalletPageLayoutProps {
  children: React.ReactNode;
  subtitle?: string;
}

export function WalletPageLayout({ children, subtitle }: WalletPageLayoutProps) {
  const { t } = useLang();

  return (
    <div className="walletPage">
      <style>{walletStyles}</style>

      <div className="walletContainer">
        <div className="walletHeader">
          <h1 className="walletTitle">SOLYD</h1>
          <p className="walletSubtitle">{subtitle || t("wallet.choose.title")}</p>
        </div>

        <div className="walletContent">{children}</div>

      </div>
    </div>
  );
}

export function LoadingSpinner({ message }: { message?: string }) {
  return (
    <div className="loadingContainer">
      <style>{walletStyles}</style>
      <div className="spinner" />
      {message && <p className="loadingText">{message}</p>}
    </div>
  );
}

export function WalletSuccessScreen({ address }: { address: string }) {
  const { t } = useLang();

  return (
    <div className="walletPage">
      <style>{walletStyles}</style>
      <div className="walletContainer">
        <div className="successIcon">✓</div>
        <h2 className="successTitle">{t("wallet.connected.title")}</h2>
        <p className="successAddress">
          {address.slice(0, 6)}...{address.slice(-4)}
        </p>
        <p className="successText">{t("wallet.redirecting")}</p>
        <div className="spinner" />
      </div>
    </div>
  );
}

export function WalletError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useLang();

  return (
    <div className="errorContainer">
      <style>{walletStyles}</style>
      <div className="errorIcon">!</div>
      <p className="errorText">{message}</p>
      {onRetry && (
        <button className="retryButton" onClick={onRetry}>
          {t("wallet.external.backButton")}
        </button>
      )}
    </div>
  );
}

const walletStyles = `
  @keyframes wallet-enter { from{opacity:0;transform:translateY(12px) scale(0.985)} to{opacity:1;transform:translateY(0) scale(1)} }
  .walletPage { min-height:100vh;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;padding:20px; }
  .walletContainer { width:100%;max-width:420px;background:#F3F3F3;border:1px solid #E4E4E7;border-radius:12px;padding:36px;animation:wallet-enter 0.35s cubic-bezier(0.25,0.46,0.45,0.94) both;box-shadow:0 16px 40px rgba(0,0,0,0.06),0 2px 8px rgba(0,0,0,0.03); }
  .walletHeader { text-align:center;margin-bottom:28px; }
  .walletTitle { font-size:24px;font-weight:900;letter-spacing:0.06em;margin:0 0 6px;color:#111; }
  .walletSubtitle { font-size:14px;color:#888;margin:0; }
  .walletContent { margin-bottom:20px; }
  .walletFooter { text-align:center;font-size:12px;color:#bbb; }
  .walletFooter p { margin:0; }
  .loadingContainer { display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 0;gap:16px; }
  .spinner { width:36px;height:36px;border:3px solid #E4E4E7;border-top-color:#111;border-radius:50%;animation:spin 1s linear infinite; }
  @keyframes spin { to{transform:rotate(360deg)} }
  .loadingText { font-size:14px;color:#888; }
  .successIcon { width:72px;height:72px;border-radius:50%;background:rgba(34,197,94,.08);border:2px solid rgba(34,197,94,.2);color:rgba(34,197,94,1);font-size:36px;display:flex;align-items:center;justify-content:center;margin:0 auto 20px; }
  .successTitle { font-size:22px;font-weight:700;margin:0 0 8px;text-align:center;color:#111; }
  .successAddress { font-family:monospace;font-size:14px;color:#7c3aed;text-align:center;margin:0 0 20px; }
  .successText { font-size:14px;color:#888;text-align:center;margin:0 0 16px; }
  .errorContainer { text-align:center;padding:24px; }
  .errorIcon { width:56px;height:56px;border-radius:50%;background:rgba(239,68,68,.08);border:2px solid rgba(239,68,68,.2);color:rgba(239,68,68,1);font-size:28px;font-weight:bold;display:flex;align-items:center;justify-content:center;margin:0 auto 16px; }
  .errorText { font-size:14px;color:rgba(239,68,68,.9);margin:0 0 16px; }
  .retryButton { padding:12px 24px;border-radius:8px;border:1px solid #ddd;background:#fff;color:#111;font-weight:600;cursor:pointer; }
  .retryButton:hover { background:#f5f5f5; }
`;