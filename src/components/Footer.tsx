"use client";

import { useLang } from "@/i18n";

type FooterProps = {
  onLinkClick?: (link: string) => void;
};

export default function Footer({ onLinkClick }: FooterProps) {
  const { t } = useLang();

  const handleClick = (e: React.MouseEvent, link: string) => {
    if (onLinkClick) {
      e.preventDefault();
      onLinkClick(link);
    }
  };

  return (
    <>
      <style>{footerStyles}</style>
      <footer className="ft">
        <div className="ft-inner">
          <span className="ft-copy">{t("footer.copy")}</span>
          <nav className="ft-links">
            <a href="https://solyd.store/policies/terms-of-service" target="_blank" rel="noopener noreferrer" className="ft-link" onClick={(e) => handleClick(e, "tos")}>{t("footer.tos")}</a>
            <span className="ft-dot">&middot;</span>
            <a href="https://solyd.store/policies/privacy-policy" target="_blank" rel="noopener noreferrer" className="ft-link" onClick={(e) => handleClick(e, "privacy")}>{t("footer.privacy")}</a>
            <span className="ft-dot">&middot;</span>
            <a href="/company" className="ft-link" onClick={(e) => handleClick(e, "company")}>{t("footer.company")}</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

const footerStyles = `
  .ft { border-top:1px solid #E4E4E7;background:#FAFAFA;padding:24px 0; }
  .ft-inner { max-width:1200px;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between; }
  .ft-copy { font-size:13px;color:#999;font-weight:500; }
  .ft-links { display:flex;align-items:center;gap:8px; }
  .ft-link { font-size:13px;color:#666;text-decoration:none;font-weight:500;transition:color 0.15s; }
  .ft-link:hover { color:#111; }
  .ft-dot { color:#ccc;font-size:13px; }
  @media(max-width:640px){ .ft-inner{flex-direction:column;gap:12px;padding:0 16px;text-align:center} }
`;