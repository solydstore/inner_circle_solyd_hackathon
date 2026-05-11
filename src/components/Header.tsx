"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useLang, LANGUAGES } from "@/i18n";
import FAQModal from "./FAQModal";

type HeaderProps = {
  onNavigate?: (page: string) => void;
  activePage?: string;
  mobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
};

export default function Header({
  onNavigate,
  activePage,
  mobileMenuOpen,
  onToggleMobileMenu,
}: HeaderProps) {
  const { lang, setLang, t } = useLang();
  const [langOpen, setLangOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleLogoClick = (e: React.MouseEvent) => {
    if (onNavigate) {
      e.preventDefault();
      onNavigate("landing");
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const currentLang = LANGUAGES.find((l) => l.code === lang);

  return (
    <>
      <style>{headerStyles}</style>
      <header className="sh">
        <div className="sh-inner">
          {/* Left — Logo */}
          <div className="sh-left">
            <Link href="/" className="sh-logo" onClick={handleLogoClick} aria-label="Solyd">
              <img src="/img/logo.png" alt="Solyd" className="sh-logo-img" />
            </Link>
          </div>

          {/* Right — FAQ + Language dropdown + mobile toggle */}
          <div className="sh-right">
            {/* FAQ trigger */}
            <button
              type="button"
              className="sh-faq-btn"
              onClick={() => setFaqOpen(true)}
              aria-label="Open FAQ"
              aria-haspopup="dialog"
              aria-expanded={faqOpen}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                style={{ flexShrink: 0 }}
              >
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" />
                <path
                  d="M6.1 6.2C6.25 5.3 7 4.7 8 4.7C9.05 4.7 9.85 5.4 9.85 6.3C9.85 7.05 9.45 7.4 8.85 7.8C8.25 8.2 8 8.55 8 9.2"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="11.3" r="0.7" fill="currentColor" />
              </svg>
              <span className="sh-faq-label">{t("header.faq")}</span>
            </button>

            {/* Language selector */}
            <div className="sh-lang-wrap" ref={dropdownRef}>
              <button
                className="sh-lang-btn"
                onClick={() => setLangOpen((v) => !v)}
                aria-label="Select language"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0 }}>
                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M1.5 8H14.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M8 1.5C9.5 3.2 10.25 5.5 10.25 8C10.25 10.5 9.5 12.8 8 14.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M8 1.5C6.5 3.2 5.75 5.5 5.75 8C5.75 10.5 6.5 12.8 8 14.5" stroke="currentColor" strokeWidth="1.2" />
                </svg>
                <span className="sh-lang-label">{currentLang?.label || "English"}</span>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" style={{ flexShrink: 0 }}>
                  <path d="M2.5 4L5 6.5L7.5 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              {langOpen && (
                <div className="sh-lang-dropdown">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      className={`sh-lang-option ${l.code === lang ? "sh-lang-active" : ""}`}
                      onClick={() => {
                        setLang(l.code);
                        setLangOpen(false);
                      }}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {onToggleMobileMenu && (
              <button
                className="sh-mobile-toggle"
                onClick={onToggleMobileMenu}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              >
                {mobileMenuOpen ? (
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                    <path d="M6 6L16 16M16 6L6 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
                    <path d="M4 6.5H18M4 11H18M4 15.5H18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>
      </header>
      <div className="sh-spacer" />
      <FAQModal open={faqOpen} onClose={() => setFaqOpen(false)} />
    </>
  );
}

const headerStyles = `
  .sh {
    position: fixed;
    top: 0; left: 0; right: 0;
    z-index: 9999;
    background: #fff;
    box-shadow: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
  }
  .sh-inner {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 24px;
    height: 64px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .sh-left { display: flex; align-items: center; }
  .sh-logo {
    display: flex; align-items: center;
    color: #111; text-decoration: none;
  }
  .sh-logo-img { height: 24px; width: auto; display: block; filter: invert(1); }
  .sh-logo:hover { opacity: 0.85; }
  .sh-right { display: flex; align-items: center; gap: 8px; }

  /* FAQ trigger */
  .sh-faq-btn {
    display: flex; align-items: center; gap: 6px;
    padding: 6px 12px;
    border: 1px solid #E4E4E7;
    border-radius: 6px;
    background: #fff;
    color: #333;
    font-size: 13px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
  }
  .sh-faq-btn:hover { border-color: #ccc; color: #111; }
  .sh-faq-btn:focus-visible { outline: 2px solid #111; outline-offset: 2px; }
  .sh-faq-label { white-space: nowrap; }

  /* Language dropdown */
  .sh-lang-wrap { position: relative; }
  .sh-lang-btn {
    display: flex; align-items: center; gap: 6px;
    padding: 6px 12px;
    border: 1px solid #E4E4E7;
    border-radius: 6px;
    background: #fff;
    color: #333;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.15s;
  }
  .sh-lang-btn:hover { border-color: #ccc; }
  .sh-lang-label { white-space: nowrap; }
  .sh-lang-dropdown {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    background: #fff;
    border: 1px solid #E4E4E7;
    border-radius: 8px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.1);
    min-width: 150px;
    padding: 4px 0;
    z-index: 10000;
  }
  .sh-lang-option {
    display: block;
    width: 100%;
    padding: 10px 16px;
    border: none;
    background: transparent;
    color: #555;
    font-size: 13px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition: background 0.1s;
  }
  .sh-lang-option:hover { background: #F5F5F5; }
  .sh-lang-active { color: #111; font-weight: 700; background: #F9F9F9; }
  .sh-lang-active:hover { background: #F0F0F0; }

  /* Mobile toggle */
  .sh-mobile-toggle {
    display: none;
    align-items: center; justify-content: center;
    width: 40px; height: 40px; padding: 0;
    border: none; background: transparent; color: #111; cursor: pointer;
  }
  .sh-spacer { height: 64px; }

  @media (max-width: 768px) {
    .sh-inner { padding: 0 16px; height: 56px; }
    .sh-spacer { height: 56px; }
    .sh-lang-label { display: none; }
    .sh-faq-btn { padding: 6px 10px; }
    .sh-mobile-toggle { display: flex; }
    .sh-logo-img { height: 20px; }
  }
  @media (max-width: 420px) {
    .sh-faq-label { display: none; }
    .sh-faq-btn { padding: 6px; width: 32px; height: 32px; justify-content: center; }
  }
`;