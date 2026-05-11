"use client";

import { useEffect, useRef, useState } from "react";
import { FAQ_ITEMS } from "@/data/faq";
import { useLang } from "@/i18n";

type FAQModalProps = {
  open: boolean;
  onClose: () => void;
};

export default function FAQModal({ open, onClose }: FAQModalProps) {
  const { t } = useLang();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  // Lock scroll, capture focus, listen for Escape.
  useEffect(() => {
    if (!open) return;

    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Move focus to the close button for keyboard users.
    requestAnimationFrame(() => closeBtnRef.current?.focus());

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      // Restore focus to the trigger.
      lastFocusedRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const onBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  const toggle = (i: number) => {
    setOpenIndex(openIndex === i ? null : i);
  };

  return (
    <>
      <style>{modalStyles}</style>
      <div
        className="fm-backdrop"
        onClick={onBackdropClick}
        role="presentation"
      >
        <div
          className="fm-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fm-title"
          ref={dialogRef}
        >
          <header className="fm-header">
            <div className="fm-header-text">
              <span className="fm-eyebrow">{t("header.faq")}</span>
              <h2 id="fm-title" className="fm-title">
                {t("faq.title")}
              </h2>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              className="fm-close"
              onClick={onClose}
              aria-label="Close FAQ"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path
                  d="M5 5L13 13M13 5L5 13"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>

          <div className="fm-body">
            <div className="fm-list">
              {FAQ_ITEMS.map((item, i) => {
                const isOpen = openIndex === i;
                return (
                  <div
                    key={i}
                    className={`fm-item ${isOpen ? "fm-item-open" : ""}`}
                  >
                    <button
                      className="fm-question"
                      onClick={() => toggle(i)}
                      aria-expanded={isOpen}
                    >
                      <span className="fm-q-text">{t(item.qKey)}</span>
                      <span
                        className={`fm-icon ${isOpen ? "fm-icon-open" : ""}`}
                        aria-hidden="true"
                      >
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                          <path
                            d="M3.5 5.25L7 8.75L10.5 5.25"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </button>
                    <div
                      className={`fm-answer ${isOpen ? "fm-answer-open" : ""}`}
                    >
                      <p className="fm-a-text">{t(item.aKey)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const modalStyles = `
  @keyframes fm-fade-in { from{opacity:0} to{opacity:1} }
  @keyframes fm-slide-up {
    from{opacity:0;transform:translateY(16px) scale(0.985)}
    to{opacity:1;transform:translateY(0) scale(1)}
  }
  @keyframes fm-slide-mobile {
    from{transform:translateY(100%)}
    to{transform:translateY(0)}
  }

  .fm-backdrop {
    position:fixed;inset:0;
    background:rgba(17,17,17,0.55);
    backdrop-filter:blur(4px);
    -webkit-backdrop-filter:blur(4px);
    z-index:10001;
    display:flex;align-items:center;justify-content:center;
    padding:24px;
    animation:fm-fade-in 0.2s ease both;
  }

  .fm-dialog {
    background:#fff;
    width:100%;
    max-width:640px;
    max-height:min(85dvh, 720px);
    border-radius:14px;
    box-shadow:0 24px 64px rgba(0,0,0,0.24),0 4px 12px rgba(0,0,0,0.08);
    display:flex;
    flex-direction:column;
    overflow:hidden;
    animation:fm-slide-up 0.28s cubic-bezier(0.25,0.46,0.45,0.94) both;
  }

  .fm-header {
    display:flex;align-items:flex-start;justify-content:space-between;gap:16px;
    padding:24px 26px 16px;
    border-bottom:1px solid #F0F0F0;
    flex-shrink:0;
  }
  .fm-header-text { flex:1;min-width:0; }
  .fm-eyebrow {
    display:inline-block;
    font-size:11px;font-weight:700;letter-spacing:0.16em;
    color:#888;text-transform:uppercase;
    margin-bottom:6px;
  }
  .fm-title {
    font-size:20px;font-weight:700;color:#111;
    margin:0;line-height:1.3;
  }
  .fm-close {
    display:flex;align-items:center;justify-content:center;
    width:36px;height:36px;
    border-radius:50%;
    border:none;background:#F3F3F3;color:#333;
    cursor:pointer;flex-shrink:0;
    transition:background 0.15s,color 0.15s;
  }
  .fm-close:hover { background:#111;color:#fff; }
  .fm-close:focus-visible {
    outline:2px solid #111;outline-offset:2px;
  }

  .fm-body {
    overflow-y:auto;
    padding:18px 22px 24px;
    overscroll-behavior:contain;
    -webkit-overflow-scrolling:touch;
  }
  .fm-list { display:flex;flex-direction:column;gap:8px; }
  .fm-item {
    background:#F3F3F3;
    border-radius:8px;
    overflow:hidden;
    transition:background 0.2s;
  }
  .fm-item:hover { background:#EEEEEE; }
  .fm-question {
    width:100%;
    display:flex;align-items:center;justify-content:space-between;gap:16px;
    padding:16px 20px;
    background:transparent;border:none;cursor:pointer;
    text-align:left;
    font-size:14px;font-weight:600;color:#111;line-height:1.4;
    font-family:inherit;
  }
  .fm-q-text { flex:1; }
  .fm-icon {
    display:flex;align-items:center;justify-content:center;
    width:24px;height:24px;border-radius:50%;
    background:#fff;color:#111;flex-shrink:0;
    transition:transform 0.25s cubic-bezier(0.34,1.56,0.64,1);
  }
  .fm-icon-open { transform:rotate(180deg); }
  .fm-answer {
    max-height:0;overflow:hidden;
    transition:max-height 0.3s ease;
  }
  .fm-answer-open { max-height:480px; }
  .fm-a-text {
    font-size:13.5px;line-height:1.65;color:#666;
    margin:0;padding:0 20px 18px;
  }

  /* Mobile: bottom sheet */
  @media(max-width:640px){
    .fm-backdrop { padding:0;align-items:flex-end; }
    .fm-dialog {
      max-width:100%;
      max-height:90dvh;
      border-radius:14px 14px 0 0;
      animation:fm-slide-mobile 0.3s cubic-bezier(0.25,0.46,0.45,0.94) both;
    }
    .fm-header { padding:20px 22px 14px; }
    .fm-title { font-size:18px; }
    .fm-body { padding:14px 18px 24px; }
    .fm-question { padding:14px 18px;font-size:13.5px; }
    .fm-a-text { padding:0 18px 16px;font-size:13px; }
  }

  @media (prefers-reduced-motion: reduce) {
    .fm-backdrop, .fm-dialog { animation:none; }
  }
`;
