"use client";

import { useState, useEffect, Fragment } from "react";
import { useLang } from "@/i18n";

// Render a tiny subset of Markdown inline: [text](https://...) -> <a>.
// Anything else is passed through as-is.
function renderInlineMarkdown(text: string) {
  if (!text) return null;
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(<Fragment key={`t${i++}`}>{text.slice(last, match.index)}</Fragment>);
    parts.push(
      <a
        key={`a${i++}`}
        href={match[2]}
        target="_blank"
        rel="noopener noreferrer"
        className="ob-legal-link"
      >
        {match[1]}
      </a>
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(<Fragment key={`t${i++}`}>{text.slice(last)}</Fragment>);
  return parts;
}

interface OnboardingFlowProps {
  initialStep?: number;
  customerId?: string | null;
  ineligible?: boolean;
}

export default function OnboardingFlow({
  initialStep = 1,
  customerId = null,
  ineligible = false,
}: OnboardingFlowProps) {
  const { t } = useLang();
  const [step, setStep] = useState(initialStep);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const stepLabels = [
    { num: 1, label: t("onboarding.step1.label") },
    { num: 2, label: t("onboarding.step2.label") },
    { num: 3, label: t("onboarding.step3.label") },
  ];

  const current = {
    title: t(`onboarding.step${step}.title`),
    description: t(`onboarding.step${step}.desc`),
    button: t(`onboarding.step${step}.button`),
    legal: t(`onboarding.step${step}.legal`),
  };

  // Check for OAuth error in URL query params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorParam = params.get("error");
    if (errorParam) {
      const errorKey = `onboarding.error.${errorParam}`;
      const translated = t(errorKey);
      setError(translated !== errorKey ? translated : t("onboarding.error.generic"));
      window.history.replaceState({}, "", "/");
    }
  }, []);

  const handleAction = () => {
    if (step === 1) {
      setLoading(true);
      setError(null);
      window.location.href = "/api/auth/shopify/start";
    } else if (step === 2) {
      // Redirect to the wallet page — it handles both CDP + external wallet
      // After wallet is saved, /wallet redirects back to / where server sees wallet → step 3
      setLoading(true);
      const params = new URLSearchParams();
      if (customerId) params.set("customer_id", customerId);
      params.set("return", "/");
      window.location.href = `/wallet?${params.toString()}`;
    } else if (step === 3) {
      window.location.href = "/inner#dashboard";
    }
  };

  const handleSignOut = () => {
    setSigningOut(true);
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/api/auth/shopify/logout";
    document.body.appendChild(form);
    form.submit();
  };

  if (ineligible) {
    return (
      <>
        <style>{onboardingStyles}</style>
        <div className="ob-page">
          <div className="ob-card">
            <div className="ob-ineligible-icon" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="#111" strokeWidth="1.6" />
                <path d="M8 12h8" stroke="#111" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <h1 className="ob-title">{t("onboarding.ineligible.title")}</h1>
            <p className="ob-desc">{t("onboarding.ineligible.desc")}</p>
            <a
              className="ob-btn ob-btn-link"
              href="https://solyd.store/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("onboarding.ineligible.button")}
            </a>
            <button
              type="button"
              className="ob-signout"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut ? t("onboarding.redirecting") : t("onboarding.ineligible.signout")}
            </button>
          </div>
        </div>
      </>
    );
  }
 
  return (
    <>
      <style>{onboardingStyles}</style>
      <div className="ob-page">
        <div className="ob-card">
          {/* Step indicator */}
          <div className="ob-steps">
            {stepLabels.map((s, i) => (
              <div key={s.num} className="ob-step-row">
                {i > 0 && (
                  <div className={`ob-step-line ${step >= s.num ? "ob-step-line-done" : ""}`} />
                )}
                <div
                  className={`ob-step-dot ${
                    step > s.num ? "ob-step-done" : step === s.num ? "ob-step-current" : ""
                  }`}
                >
                  {step > s.num ? (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M2.5 6L5 8.5L9.5 3.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    s.num
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Error message */}
          {error && (
            <div className="ob-error">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="7" stroke="#DC2626" strokeWidth="1.5" />
                <path d="M8 5V9" stroke="#DC2626" strokeWidth="1.5" strokeLinecap="round" />
                <circle cx="8" cy="11.5" r="0.75" fill="#DC2626" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Content */}
          <h1 className="ob-title">{current.title}</h1>
          <p className="ob-desc">{current.description}</p>
          <button className="ob-btn" onClick={handleAction} disabled={loading}>
            {loading ? t("onboarding.redirecting") : current.button}
          </button>
          <p className="ob-legal">{renderInlineMarkdown(current.legal)}</p>
        </div>
      </div>
    </>
  );
}

const onboardingStyles = `
  @keyframes ob-enter { from{opacity:0;transform:translateY(14px) scale(0.985)} to{opacity:1;transform:translateY(0) scale(1)} }
  .ob-page { min-height:calc(100dvh - 64px);background:#fff;display:flex;align-items:center;justify-content:center;padding:40px 20px; }
  .ob-card { width:100%;max-width:460px;background:#F3F3F3;border-radius:8px;padding:40px 36px;text-align:center;animation:ob-enter 0.38s cubic-bezier(0.25,0.46,0.45,0.94) both;box-shadow:0 20px 48px rgba(0,0,0,0.06),0 2px 8px rgba(0,0,0,0.03); }
  .ob-steps { display:flex;align-items:center;justify-content:center;gap:0;margin-bottom:36px; }
  .ob-step-row { display:flex;align-items:center;gap:0; }
  .ob-step-line { width:48px;height:2px;background:#ddd;margin:0 4px;border-radius:1px;transition:background 0.3s; }
  .ob-step-line-done { background:#111; }
  .ob-step-dot { width:28px;height:28px;border-radius:50%;background:#fff;border:2px solid #ddd;color:#bbb;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all 0.32s cubic-bezier(0.34,1.56,0.64,1); }
  .ob-step-current { background:#111;border-color:#111;color:#fff; }
  .ob-step-done { background:#111;border-color:#111;color:#fff; }
  .ob-error { display:flex;align-items:center;gap:10px;padding:12px 16px;background:#FEF2F2;border:1px solid #FECACA;border-radius:6px;margin-bottom:20px;text-align:left;font-size:13px;color:#991B1B;line-height:1.4; }
  .ob-error svg { flex-shrink:0; }
  .ob-title { font-size:22px;font-weight:700;color:#111;margin:0 0 12px;line-height:1.3; }
  .ob-desc { font-size:14px;line-height:1.65;color:#666;margin:0 0 28px; }
  .ob-btn { display:block;width:100%;padding:15px 24px;border-radius:0;background:#111;color:#fff;font-size:15px;font-weight:600;border:none;cursor:pointer;transition:background 0.15s,transform 0.12s,box-shadow 0.18s;position:relative;overflow:hidden; }
  .ob-btn::after { content:'';position:absolute;top:0;left:-80%;width:55%;height:100%;background:linear-gradient(105deg,transparent,rgba(255,255,255,0.07),transparent);transform:skewX(-18deg);transition:left 0.5s ease; }
  .ob-btn:not(:disabled):hover::after { left:140%; }
  .ob-btn:hover { background:#1a1a1a;transform:translateY(-1px);box-shadow:0 6px 20px rgba(0,0,0,0.18); }
  .ob-btn:active { transform:translateY(0);background:#000;box-shadow:none; }
  .ob-btn:disabled { background:#888;cursor:not-allowed;transform:none; }
  .ob-legal { font-size:11.5px;line-height:1.5;color:#aaa;margin:20px 0 0; }
  .ob-legal-link { color:#777;text-decoration:underline;text-underline-offset:2px; }
  .ob-legal-link:hover { color:#444; }
  .ob-btn-link { display:flex;align-items:center;justify-content:center;text-decoration:none; }
  .ob-ineligible-icon { width:56px;height:56px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;border:1px solid #E4E4E7; }
  .ob-signout { margin-top:18px;background:transparent;border:none;color:#777;font-size:12.5px;font-weight:500;cursor:pointer;text-decoration:underline;text-underline-offset:2px;font-family:inherit;padding:4px; }
  .ob-signout:hover:not(:disabled) { color:#222; }
  .ob-signout:disabled { color:#bbb;cursor:not-allowed; }
  @media(max-width:520px){ .ob-card{padding:32px 24px} .ob-step-line{width:36px} .ob-title{font-size:20px} }
`;