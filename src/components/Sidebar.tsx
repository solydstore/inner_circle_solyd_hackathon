"use client";

import { useLang } from "@/i18n";

type SidebarUser = {
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  imageUrl: string | null;
  emailAddress: { emailAddress: string } | null;
  walletAddress: string | null;
} | null;

type SidebarTier = "none" | "silver" | "purple" | "plasma";

type SidebarProps = {
  activeItem: string;
  onNavigate: (item: string) => void;
  onLogout?: () => void;
  user?: SidebarUser;
  tier?: SidebarTier;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  dataTour?: string;
};

function truncateWallet(addr: string, chars = 4): string {
  if (!addr || addr.length <= chars * 2 + 3) return addr || "";
  return addr.slice(0, chars) + "..." + addr.slice(-chars);
}

function getInitials(user: NonNullable<SidebarUser>): string {
  const f = user.firstName?.[0] || "";
  const l = user.lastName?.[0] || "";
  if (f || l) return (f + l).toUpperCase();
  if (user.displayName) return user.displayName[0].toUpperCase();
  if (user.emailAddress?.emailAddress) return user.emailAddress.emailAddress[0].toUpperCase();
  return "?";
}

const MENU_ICONS: Record<string, React.ReactNode> = {
  dashboard: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="1.5" y="1.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="10.5" y="1.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="1.5" y="10.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/><rect x="10.5" y="10.5" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.5"/></svg>),
  orders: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M3 5.25L9 2.25L15 5.25V12.75L9 15.75L3 12.75V5.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M3 5.25L9 8.25M9 8.25L15 5.25M9 8.25V15.75" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>),
  rewards: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="2.25" y="6.75" width="13.5" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M9 6.75V15.75" stroke="currentColor" strokeWidth="1.5"/><path d="M9 6.75C9 6.75 9 4.5 6.75 3.375C4.5 2.25 3.75 4.5 5.25 5.625C6.75 6.75 9 6.75 9 6.75Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M9 6.75C9 6.75 9 4.5 11.25 3.375C13.5 2.25 14.25 4.5 12.75 5.625C11.25 6.75 9 6.75 9 6.75Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>),
  account: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="6" r="3" stroke="currentColor" strokeWidth="1.5"/><path d="M3 15.75C3 13.1266 5.68629 11.25 9 11.25C12.3137 11.25 15 13.1266 15 15.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>),
  webshop: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7.25" stroke="currentColor" strokeWidth="1.5"/><path d="M1.75 9H16.25" stroke="currentColor" strokeWidth="1.5"/><path d="M9 1.75C10.7 3.7 11.75 6.2 11.75 9C11.75 11.8 10.7 14.3 9 16.25" stroke="currentColor" strokeWidth="1.5"/><path d="M9 1.75C7.3 3.7 6.25 6.2 6.25 9C6.25 11.8 7.3 14.3 9 16.25" stroke="currentColor" strokeWidth="1.5"/></svg>),
  support: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7.25" stroke="currentColor" strokeWidth="1.5"/><path d="M9 12.75V12.755" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M9 10.5C9 9 10.5 8.625 10.5 7.5C10.5 6.67157 9.82843 6 9 6C8.17157 6 7.5 6.67157 7.5 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>),
  tutorial: (<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7.25" stroke="currentColor" strokeWidth="1.5"/><path d="M7 6.25L11.25 9L7 11.75V6.25Z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/></svg>),
};

const PRIMARY_KEYS = ["dashboard", "rewards", "orders", "account"];
const SECONDARY_KEYS = ["webshop", "tutorial", "support"];

export default function Sidebar({ activeItem, onNavigate, onLogout, user, tier, mobileOpen, onMobileClose, dataTour }: SidebarProps) {
  const { t } = useLang();
  const initials = user ? getInitials(user) : "";
  const displayName = user?.displayName || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || null;
  const email = user?.emailAddress?.emailAddress || null;
  const wallet = user?.walletAddress ? truncateWallet(user.walletAddress) : null;

  const handleItemClick = (key: string) => {
    onNavigate(key);
    onMobileClose?.();
  };

  return (
    <>
      <style>{sidebarStyles}</style>
      <aside className={`sb ${mobileOpen ? "sb-mobile-open" : ""}`}>
        {user && (
          <div className="sb-profile">
            {tier && tier !== "none" ? (
              <img src={`/img/tier-${tier}.png`} alt={`${tier} tier`} className="sb-avatar sb-avatar-tier" />
            ) : user.imageUrl ? (
              <img src={user.imageUrl} alt="" className="sb-avatar" />
            ) : (
              <div className="sb-avatar sb-avatar-fallback">{initials}</div>
            )}
            <div className="sb-profile-info">
              <div className="sb-profile-name">{displayName || email}</div>
              <div className="sb-profile-meta">
                {email && displayName && <span className="sb-profile-email">{email}</span>}
                {wallet && <span className="sb-profile-wallet">{wallet}</span>}
              </div>
            </div>
          </div>
        )}

        <nav className="sb-nav" data-tour={dataTour}>
          {PRIMARY_KEYS.map((key) => (
            <button key={key} className={`sb-item ${activeItem === key ? "sb-item-active" : ""}`} onClick={() => handleItemClick(key)}>
              <span className="sb-icon">{MENU_ICONS[key]}</span>
              <span className="sb-label">{t(`sidebar.${key}`)}</span>
            </button>
          ))}
          <div className="sb-divider" />
          {SECONDARY_KEYS.map((key) => (
            <button key={key} className={`sb-item ${activeItem === key ? "sb-item-active" : ""}`} onClick={() => handleItemClick(key)}>
              <span className="sb-icon">{MENU_ICONS[key]}</span>
              <span className="sb-label">{t(`sidebar.${key}`)}</span>
            </button>
          ))}
        </nav>

        <div className="sb-bottom">
          <button className="sb-logout" onClick={() => onLogout?.()}>
            <span className="sb-label">{t("sidebar.logout")}</span>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="sb-logout-icon"><path d="M6 14H3.33333C2.97971 14 2.64057 13.8595 2.39052 13.6095C2.14048 13.3594 2 13.0203 2 12.6667V3.33333C2 2.97971 2.14048 2.64057 2.39052 2.39052C2.64057 2.14048 2.97971 2 3.33333 2H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M10.6667 11.3333L14 8L10.6667 4.66667" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M14 8H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>
      </aside>
    </>
  );
}

const sidebarStyles = `
  .sb { width:250px;background:#FAFAFA;border-right:1px solid #EFEFEF;display:flex;flex-direction:column;padding:0 16px 16px;position:fixed;top:64px;left:0;bottom:0;z-index:100;overflow-y:auto; }
  .sb-profile { display:flex;align-items:center;gap:10px;padding:20px 4px 16px; }
  .sb-avatar { width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0; }
  .sb-avatar-tier { width:44px;height:44px;border-radius:0;object-fit:contain;background:transparent;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.12)); }
  .sb-avatar-fallback { background:#f0f0f0;color:#555;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;border:1px solid #e5e5e5; }
  .sb-profile-info { display:flex;flex-direction:column;min-width:0; }
  .sb-profile-name { font-size:13px;font-weight:600;color:#111;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis; }
  .sb-profile-meta { display:flex;flex-direction:column;gap:1px;margin-top:2px; }
  .sb-profile-email { font-size:11px;color:#999;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px; }
  .sb-profile-wallet { font-size:10.5px;color:#aaa;line-height:1.3;white-space:nowrap;font-family:'SF Mono','Menlo','Consolas',monospace; }
  .sb-nav { display:flex;flex-direction:column;gap:4px;flex:1; }
  .sb-item { display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:4px;border:none;background:transparent;color:#555;font-size:14px;font-weight:500;cursor:pointer;transition:background 0.14s ease,color 0.14s ease;text-align:left;width:100%;position:relative; }
  .sb-item:hover { background:#F0F0F0;color:#222; }
  .sb-item-active { background:#E4E4E7;color:#111;font-weight:600; }
  .sb-item-active:hover { background:#E4E4E7; }
  .sb-item-active::before { content:'';position:absolute;left:0;top:8px;bottom:8px;width:3px;border-radius:0 2px 2px 0;background:#111; }
  .sb-icon { display:flex;align-items:center;justify-content:center;width:20px;height:20px;flex-shrink:0; }
  .sb-label { white-space:nowrap; }
  .sb-divider { height:1px;background:#E4E4E7;margin:8px 0;flex-shrink:0; }
  .sb-bottom { padding-top:16px; }
  .sb-logout { display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 14px;border-radius:4px;border:none;background:#111;color:#fff;font-size:14px;font-weight:600;cursor:pointer;transition:background 0.12s; }
  .sb-logout:hover { background:#222; }
  .sb-logout-icon { opacity:0.7; }
  @media(max-width:768px){ .sb{display:none;position:fixed;top:56px;left:0;right:0;bottom:0;width:100%;border-right:none;z-index:9998;padding:0 20px 20px} .sb-mobile-open{display:flex} .sb-profile-email{max-width:240px} }
`;