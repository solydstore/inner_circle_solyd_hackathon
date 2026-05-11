"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";

// Dynamically import VipClient (it's a client component, no SSR issues)
const VipClient = dynamic(() => import("../inner/vip-client"), { ssr: false });

// ============================================
// MOCK DATA
// ============================================

const MOCK_CUSTOMER = {
  id: "gid://shopify/Customer/1234567890",
  firstName: "Alex",
  lastName: "Demo",
  displayName: "Alex Demo",
  imageUrl: null,
  emailAddress: { emailAddress: "alex.demo@example.com" },
  phoneNumber: { phoneNumber: "+1 555-0123" },
  defaultAddress: {
    city: "Budapest",
    zoneCode: "BU",
    territoryCode: "HU",
  },
  wallet: { value: "DemoWa11etAddr3ss1234567890abcdefghijklmn" },
  orders: {
    nodes: [
      {
        id: "gid://shopify/Order/1001",
        name: "#1001",
        processedAt: "2025-12-15T14:30:00Z",
        totalPrice: { amount: "89.00", currencyCode: "USD" },
        mintData: {
          value: JSON.stringify({
            "gid://shopify/LineItem/2001": {
              sku: "HOODIE-BLK-M",
              mint_status: "minted",
              wallet_address: "DemoWa11etAddr3ss1234567890abcdefghijklmn",
              asset_id: "DemoAsset111111111111111111111111111111111",
              txn_hash: "DemoTxn1111111111111111111111111111111111111111",
              claimed_at: "2025-12-16T10:00:00Z",
              attempts: 1,
            },
            "gid://shopify/LineItem/2002": {
              sku: "TSHIRT-WHT-L",
              mint_status: "unclaimed",
            },
          }),
        },
        lineItems: {
          nodes: [
            {
              id: "gid://shopify/LineItem/2001",
              name: "SOLYD Genesis Hoodie",
              quantity: 1,
              sku: "HOODIE-BLK-M",
              variantTitle: "Black / M",
              image: { url: "/img/sbt.png", altText: "Genesis Hoodie" },
              totalPrice: { amount: "59.00", currencyCode: "USD" },
            },
            {
              id: "gid://shopify/LineItem/2002",
              name: "SOLYD Classic Tee",
              quantity: 1,
              sku: "TSHIRT-WHT-L",
              variantTitle: "White / L",
              image: { url: "/img/sbt.png", altText: "Classic Tee" },
              totalPrice: { amount: "30.00", currencyCode: "USD" },
            },
          ],
        },
      },
      {
        id: "gid://shopify/Order/1002",
        name: "#1002",
        processedAt: "2026-01-20T09:15:00Z",
        totalPrice: { amount: "120.00", currencyCode: "USD" },
        mintData: {
          value: JSON.stringify({
            "gid://shopify/LineItem/3001": {
              sku: "CAP-BLK",
              mint_status: "in_progress",
              wallet_address: "DemoWa11etAddr3ss1234567890abcdefghijklmn",
              attempts: 2,
            },
          }),
        },
        lineItems: {
          nodes: [
            {
              id: "gid://shopify/LineItem/3001",
              name: "SOLYD Snapback Cap",
              quantity: 1,
              sku: "CAP-BLK",
              variantTitle: "Black",
              image: { url: "/img/sbt.png", altText: "Snapback Cap" },
              totalPrice: { amount: "35.00", currencyCode: "USD" },
            },
            {
              id: "gid://shopify/LineItem/3002",
              name: "SOLYD Crew Socks 3-Pack",
              quantity: 1,
              sku: "SOCKS-3PK",
              variantTitle: null,
              image: { url: "/img/sbt.png", altText: "Crew Socks" },
              totalPrice: { amount: "25.00", currencyCode: "USD" },
            },
            {
              id: "gid://shopify/LineItem/3003",
              name: "SOLYD Windbreaker Jacket",
              quantity: 1,
              sku: "JACKET-NVY-L",
              variantTitle: "Navy / L",
              image: { url: "/img/sbt.png", altText: "Windbreaker" },
              totalPrice: { amount: "60.00", currencyCode: "USD" },
            },
          ],
        },
      },
      {
        id: "gid://shopify/Order/1003",
        name: "#1003",
        processedAt: "2026-03-01T18:45:00Z",
        totalPrice: { amount: "45.00", currencyCode: "USD" },
        mintData: null,
        lineItems: {
          nodes: [
            {
              id: "gid://shopify/LineItem/4001",
              name: "SOLYD Limited Edition Poster",
              quantity: 1,
              sku: "POSTER-LTD",
              variantTitle: null,
              image: { url: "/img/sbt.png", altText: "Limited Poster" },
              totalPrice: { amount: "45.00", currencyCode: "USD" },
            },
          ],
        },
      },
    ],
  },
};

// ============================================
// ONBOARDING FLOW (Step 1: Shopify, Step 2: Wallet, Step 3: Claim)
// ============================================

const STEPS = [
  { num: 1, label: "Sign In" },
  { num: 2, label: "Create Wallet" },
  { num: 3, label: "Claim" },
];

const STEP_CONTENT: Record<number, { title: string; description: string; button: string; legal: string }> = {
  1: {
    title: "Sign in with Shopify",
    description: "Sign in with the Shopify account you used to purchase from our store. We'll verify your purchase so you can claim your collectibles.",
    button: "Connect Shopify",
    legal: "You will be redirected to Shopify to securely verify your account. We never store your Shopify password.",
  },
  2: {
    title: "Create Wallet",
    description: "If you want to claim your collectible, you need to create a Wallet. We made it super easy for you.",
    button: "Create Wallet",
    legal: "We use a secure wallet connection provided by Phantom. Learn more.",
  },
  3: {
    title: "Claim your Collectibles",
    description: "You're all set! Browse your eligible items and claim your on-chain collectibles.",
    button: "Go to VIP Area",
    legal: "Collectibles are minted as Soulbound Tokens on Solana and cannot be transferred.",
  },
};

function OnboardingFlow() {
  const [step, setStep] = useState(1);

  const current = STEP_CONTENT[step];

  const handleAction = () => {
    if (step === 1) {
      // In real app: redirect to /api/auth/shopify/start
      // Demo: simulate coming back from Shopify → go to step 2
      setStep(2);
    } else if (step === 2) {
      // In real app: trigger Phantom wallet creation
      setStep(3);
    } else {
      alert("Demo mode — would navigate to VIP Area");
    }
  };

  return (
    <>
      <style>{onboardingStyles}</style>
      <div className="ob-page">
        <div className="ob-card">
          {/* Step indicator */}
          <div className="ob-steps">
            {STEPS.map((s, i) => (
              <div key={s.num} className="ob-step-row">
                {i > 0 && (
                  <div className={`ob-step-line ${step >= s.num ? "ob-step-line-done" : ""}`} />
                )}
                <div className={`ob-step-dot ${step > s.num ? "ob-step-done" : step === s.num ? "ob-step-current" : ""}`}>
                  {step > s.num ? (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6L5 8.5L9.5 3.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  ) : (
                    s.num
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Content */}
          <h1 className="ob-title">{current.title}</h1>
          <p className="ob-desc">{current.description}</p>
          <button className="ob-btn" onClick={handleAction}>
            {current.button}
          </button>
          <p className="ob-legal">{current.legal}</p>
        </div>
      </div>
    </>
  );
}

const onboardingStyles = `
  .ob-page {
    min-height: calc(100dvh - 64px);
    background: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
  }
  .ob-card {
    width: 100%;
    max-width: 460px;
    background: #F3F3F3;
    border-radius: 8px;
    padding: 40px 36px;
    text-align: center;
  }

  /* Step indicator */
  .ob-steps {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0;
    margin-bottom: 36px;
  }
  .ob-step-row {
    display: flex;
    align-items: center;
    gap: 0;
  }
  .ob-step-line {
    width: 48px;
    height: 2px;
    background: #ddd;
    margin: 0 4px;
    border-radius: 1px;
    transition: background 0.3s;
  }
  .ob-step-line-done {
    background: #111;
  }
  .ob-step-dot {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #fff;
    border: 2px solid #ddd;
    color: #bbb;
    font-size: 12px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 0.3s;
  }
  .ob-step-current {
    background: #111;
    border-color: #111;
    color: #fff;
  }
  .ob-step-done {
    background: #111;
    border-color: #111;
    color: #fff;
  }

  /* Content */
  .ob-title {
    font-size: 22px;
    font-weight: 700;
    color: #111;
    margin: 0 0 12px;
    line-height: 1.3;
  }
  .ob-desc {
    font-size: 14px;
    line-height: 1.65;
    color: #666;
    margin: 0 0 28px;
  }
  .ob-btn {
    display: block;
    width: 100%;
    padding: 15px 24px;
    border-radius: 0;
    background: #111;
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    border: none;
    cursor: pointer;
    transition: background 0.15s, transform 0.1s;
  }
  .ob-btn:hover {
    background: #222;
    transform: translateY(-1px);
  }
  .ob-btn:active {
    transform: translateY(0);
    background: #000;
  }
  .ob-legal {
    font-size: 11.5px;
    line-height: 1.5;
    color: #aaa;
    margin: 20px 0 0;
  }

  /* Responsive */
  @media (max-width: 520px) {
    .ob-card {
      padding: 32px 24px;
    }
    .ob-step-line {
      width: 36px;
    }
    .ob-title {
      font-size: 20px;
    }
  }
`;

// ============================================
// WALLET PREVIEW (simplified, no Phantom needed)
// ============================================

function WalletPreview() {
  return (
    <>
      <style>{walletStyles}</style>
      <div className="walletPage">
        <div className="walletOrb walletOrb1" />
        <div className="walletOrb walletOrb2" />
        <div className="walletContent">
          <h1 className="walletTitle">Connect Wallet</h1>
          <p className="walletSub">Connect your Solana wallet</p>
          <div className="walletCard">
            <div className="walletIcon">👻</div>
            <div>
              <div className="walletName">Phantom</div>
              <div className="walletDesc">Connect your Phantom wallet</div>
            </div>
          </div>
          <button
            className="walletConnectBtn"
            onClick={() => alert("Demo mode — wallet connection disabled")}
          >
            Connect Phantom
          </button>
          <button className="walletCancelBtn" onClick={() => alert("Demo mode — would go back to VIP page")}>
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}

const walletStyles = `
  .walletPage { min-height:100dvh;background:#070A0F;color:rgba(255,255,255,.92);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center; }
  .walletOrb { position:absolute;border-radius:50%;filter:blur(80px);pointer-events:none; }
  .walletOrb1 { width:500px;height:500px;background:rgba(139,92,246,.10);top:-150px;right:-100px; }
  .walletOrb2 { width:400px;height:400px;background:rgba(56,189,248,.08);bottom:-100px;left:-80px; }
  .walletContent { position:relative;z-index:1;width:100%;max-width:420px;padding:40px 24px;text-align:center; }
  .walletTitle { font-size:28px;font-weight:800;margin:0 0 8px;background:linear-gradient(135deg,#fff 30%,rgba(139,92,246,.9) 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text; }
  .walletSub { font-size:14px;opacity:.5;margin:0 0 32px; }
  .walletCard { display:flex;align-items:center;gap:14px;padding:16px 20px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin-bottom:24px;text-align:left; }
  .walletIcon { font-size:32px; }
  .walletName { font-weight:700;font-size:15px;margin-bottom:2px; }
  .walletDesc { font-size:12px;opacity:.4; }
  .walletConnectBtn { width:100%;padding:16px;border-radius:14px;background:linear-gradient(135deg,rgba(139,92,246,.85),rgba(56,189,248,.85));color:#fff;font-size:15px;font-weight:700;border:none;cursor:pointer;margin-bottom:12px;transition:transform .15s; }
  .walletConnectBtn:hover { transform:translateY(-1px); }
  .walletCancelBtn { width:100%;padding:14px;border-radius:12px;border:1px solid rgba(255,255,255,.08);background:transparent;color:rgba(255,255,255,.5);font-weight:600;cursor:pointer;font-size:14px; }
  .walletCancelBtn:hover { border-color:rgba(255,255,255,.15); }
`;

// ============================================
// VIP MINT PROGRESS BAR (new design)
// ============================================

function VipMintProgress() {
  const [fakePct, setFakePct] = useState(0);
  const txId = "0X8F...E2A";

  // Demo: slowly creep progress for preview
  useState(() => {
    let pct = 0;
    const timer = setInterval(() => {
      pct += 0.4 + Math.random() * 0.6;
      if (pct > 75) { clearInterval(timer); pct = 75; }
      setFakePct(Math.round(pct));
    }, 600);
  });

  return (
    <>
      <style>{mintBarStyles}</style>
      <div className="mp-bar">
        <div className="mp-top">
          <div className="mp-left">
            <div className="mp-status-row">
              <span className="mp-dot" />
              <span className="mp-status-label">ACTIVE CLAIM IN PROGRESS</span>
            </div>
            <div className="mp-nft-name">Mint Tiger Collectible</div>
          </div>
          <div className="mp-right">
            <span className="mp-right-label">STATUS</span>
            <span className="mp-right-value">Minting on Solana...</span>
          </div>
        </div>
        <div className="mp-track">
          <div className="mp-fill" style={{ width: fakePct + "%" }} />
        </div>
        <div className="mp-bottom">
          <div className="mp-txid">TRANSACTION ID: {txId}</div>
          <div className="mp-pct">{fakePct}% COMPLETE</div>
        </div>
      </div>
    </>
  );
}

const mintBarStyles = `
  .mp-bar {
    background: #fff;
    border: 1px solid rgba(198,198,198,0.15);
    border-radius: 8px;
    box-shadow: 0 20px 40px rgba(26,28,28,0.06);
    padding: 20px 24px 16px;
    margin: 0 auto 24px;
    max-width: 60%;
    width: 100%;
  }
  .mp-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 16px;
    gap: 16px;
  }
  .mp-left {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .mp-status-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .mp-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #00451F;
    flex-shrink: 0;
    box-shadow: 0 0 6px 2px rgba(0,69,31,0.45), 0 0 12px 4px rgba(0,69,31,0.2);
    animation: mp-glow 2s ease-in-out infinite;
  }
  @keyframes mp-glow {
    0%, 100% { box-shadow: 0 0 6px 2px rgba(0,69,31,0.45), 0 0 12px 4px rgba(0,69,31,0.2); }
    50% { box-shadow: 0 0 8px 3px rgba(0,69,31,0.6), 0 0 18px 6px rgba(0,69,31,0.3); }
  }
  .mp-status-label {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: #00451F;
    text-transform: uppercase;
  }
  .mp-nft-name {
    font-size: 18px;
    font-weight: 600;
    color: #111;
  }
  .mp-right {
    display: flex;
    align-items: baseline;
    gap: 8px;
    flex-shrink: 0;
  }
  .mp-right-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: #999;
    text-transform: uppercase;
  }
  .mp-right-value {
    font-size: 14px;
    font-weight: 500;
    color: #111;
  }
  .mp-track {
    width: 100%;
    height: 6px;
    background: #F0F0F0;
    border-radius: 3px;
    overflow: hidden;
  }
  .mp-fill {
    height: 100%;
    background: #00451F;
    border-radius: 3px;
    transition: width 0.6s ease-out;
  }
  .mp-bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 10px;
  }
  .mp-txid {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.03em;
    color: #aaa;
    text-transform: uppercase;
    font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  }
  .mp-pct {
    font-size: 12px;
    font-weight: 700;
    color: #111;
    letter-spacing: 0.03em;
    font-variant-numeric: tabular-nums;
    text-transform: uppercase;
  }
  @media (max-width: 520px) {
    .mp-bar { padding: 16px; max-width: 100%; }
    .mp-top { flex-direction: column; gap: 12px; }
    .mp-right { text-align: left; }
  }
`;

// ============================================
// DEMO PAGE SHELL
// ============================================

type Page = "landing" | "vip" | "wallet" | "shop" | "support";

const DEMO_USER = {
  firstName: MOCK_CUSTOMER.firstName,
  lastName: MOCK_CUSTOMER.lastName,
  displayName: MOCK_CUSTOMER.displayName,
  imageUrl: MOCK_CUSTOMER.imageUrl,
  emailAddress: MOCK_CUSTOMER.emailAddress,
  walletAddress: MOCK_CUSTOMER.wallet?.value || null,
};

export default function DemoPage() {
  const [page, setPage] = useState<Page>("landing");
  const [loggedIn, setLoggedIn] = useState(true);
  const [sidebarItem, setSidebarItem] = useState("rewards");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isVipArea = page === "vip";

  const handleNavigate = (target: string) => {
    setMobileMenuOpen(false);
    if (target === "shop" || target === "support") {
      alert(`Demo mode — "${target}" would navigate to an external page`);
      return;
    }
    setPage(target as Page);
  };

  const handleSidebarNavigate = (item: string) => {
    if (item === "webshop" || item === "support") {
      alert(`Demo mode — "${item}" would navigate to an external page`);
      return;
    }
    setSidebarItem(item);
  };

  return (
    <div style={{ minHeight: "100dvh", background: "#fff" }}>
      <Header
        activePage={isVipArea ? "vip" : undefined}
        onNavigate={handleNavigate}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
      />

      {/* Demo controls */}
      <style>{demoBarStyles}</style>
      <div className="demoBar">
        <span className="demoBarLabel">DEMO</span>
        {(["landing", "vip", "wallet"] as Page[]).map((p) => (
          <button
            key={p}
            className={`demoBarTab ${page === p ? "demoBarTabActive" : ""}`}
            onClick={() => setPage(p)}
          >
            {p === "landing" ? "Landing" : p === "vip" ? "VIP Dashboard" : "Wallet"}
          </button>
        ))}
        <div style={{ marginLeft: "auto" }} />
        <label className="demoBarToggle">
          <input
            type="checkbox"
            checked={loggedIn}
            onChange={(e) => setLoggedIn(e.target.checked)}
          />
          Logged in
        </label>
      </div>

      {/* Page content */}
      {page === "landing" && <OnboardingFlow />}

      {page === "vip" && (
        <>
          <style>{vipOverrideStyles}</style>
          <style>{claimRewardsStyles}</style>
          <style>{rewardsGridStyles}</style>
          <div className="vip-layout">
            <Sidebar
              activeItem={sidebarItem}
              onNavigate={handleSidebarNavigate}
              user={loggedIn ? DEMO_USER : null}
              mobileOpen={mobileMenuOpen}
              onMobileClose={() => setMobileMenuOpen(false)}
            />
            <main className="vip-main">

              {/* === YOUR REWARDS === */}
              {sidebarItem === "rewards" && (
                <>
                  <div className="vr-hero">
                    <h1 className="vr-title">VIP Rewards</h1>
                    <p className="vr-desc">
                      Exclusive utility and digital collectibles reserved for our most active SOLYD community members. Claim your privileges below.
                    </p>
                  </div>

                  <VipMintProgress />

                  <div className="cr-box">
                    <div className="cr-left">
                      <h2 className="cr-title">Claim your Rewards</h2>
                      <p className="cr-desc">Unlock early access to the upcoming SOLYD Genesis hardware line. Available exclusively for Penguin Case holders.</p>
                    </div>
                    <button className="cr-btn">CLAIM ALL</button>
                  </div>

                  <div className="rw-sort-row">
                    <span className="rw-sort-text">SORT: NEWEST FIRST</span>
                  </div>

                  <div className="rw-grid">
                    <div className="rw-card">
                      <div className="rw-img" style={{ background: "linear-gradient(135deg, #2d1b4e 0%, #1a3a2a 50%, #3b2d5e 100%)" }}>
                        <span className="rw-badge">LEGENDARY</span>
                      </div>
                      <div className="rw-body">
                        <h3 className="rw-name">Camoflower Case</h3>
                        <p className="rw-desc">A unique high-fidelity 3D tiger representing strength and digital sovereignty. Limited to eligible VIP members.</p>
                        <div className="rw-divider" />
                        <div className="rw-footer">
                          <div className="rw-eligibility">
                            <span className="rw-elig-label">ELIGIBILITY</span>
                            <span className="rw-elig-value">Member Rank #04+</span>
                          </div>
                          <button className="rw-order-btn">VIEW ORDER</button>
                        </div>
                      </div>
                    </div>

                    <div className="rw-card">
                      <div className="rw-img" style={{ background: "linear-gradient(135deg, #3a3a3a 0%, #555 40%, #2a2a2a 100%)" }}>
                        <span className="rw-badge rw-badge-dark">EXCLUSIVE</span>
                      </div>
                      <div className="rw-body">
                        <h3 className="rw-name">Geomorph Case</h3>
                        <p className="rw-desc">Unlock early access to the upcoming SOLYD Genesis hardware line. Available exclusively for Penguin Case holders.</p>
                        <div className="rw-divider" />
                        <div className="rw-footer">
                          <div className="rw-eligibility">
                            <span className="rw-elig-label">REQUIRES</span>
                            <span className="rw-elig-value">Penguin Case</span>
                          </div>
                          <button className="rw-order-btn rw-order-btn-dark">VIEW ORDER</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* === DASHBOARD === */}
              {sidebarItem === "dashboard" && (
                <>
                  <style>{dashboardStyles}</style>
                  <div className="db-grid">
                    {/* Row 1: Hero (col 1-2) + Stats card (col 3) */}
                    <div className="db-hero">
                      <h1 className="db-title">VIP AREA</h1>
                      <p className="db-desc">Welcome back, {MOCK_CUSTOMER.firstName}. Your curated collection of high-fidelity physical assets and digital twins is synchronized.</p>
                    </div>
                    <div className="db-stat-card">
                      <span className="db-stat-label">TOTAL COLLECTIBLES OWNED</span>
                      <span className="db-stat-number">12</span>
                    </div>
                  </div>

                  <div className="db-separator">
                    <span className="db-sep-title">CURRENT COLLECTIBLES</span>
                    <span className="db-sep-sort">SORT: NEWEST FIRST</span>
                  </div>

                  {/* Collectibles 3-column grid */}
                  <style>{collectiblesGridStyles}</style>
                  <div className="cg-grid">
                    {/* Featured card — spans col 1-2 */}
                    <div className="cg-featured">
                      <div className="cg-featured-img" style={{ background: "linear-gradient(135deg, #2a2a2a 0%, #3d3d3d 50%, #1a1a1a 100%)" }}>
                        <div className="cg-featured-overlay">
                          <div className="cg-featured-bottom">
                            <div className="cg-featured-left">
                              <span className="cg-edition-badge">LIMITED EDITION</span>
                              <h3 className="cg-featured-title">NEW CASE DROP</h3>
                              <p className="cg-featured-date">OCT 24, 2025</p>
                            </div>
                            <div className="cg-featured-right">
                              <button className="cg-arrow-btn" onClick={() => alert("Demo — would navigate to drop page")}>
                                <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M5 13L13 5M13 5H6M13 5V12" stroke="#111" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Next Drop card — col 3 */}
                    <div className="cg-next">
                      <p className="cg-next-label">NEXT DROP</p>
                      <h3 className="cg-next-title">MONOLITH SERIES II</h3>
                      <p className="cg-next-desc">Exclusive early access for all VIP members starts in 48h</p>
                      <div className="cg-next-bar">
                        <div className="cg-next-bar-fill" style={{ width: "75%" }} />
                      </div>
                      <div className="cg-next-bar-info">
                        <span className="cg-next-bar-label">ALLOCATION FILLED</span>
                        <span className="cg-next-bar-pct">75%</span>
                      </div>
                    </div>
                  </div>

                  {/* 3-column showcase row */}
                  <style>{showcaseStyles}</style>
                  <div className="sc-grid">
                    <div className="sc-card">
                      <div className="sc-img" style={{ background: "linear-gradient(145deg, #b0b0b0 0%, #d0d0d0 50%, #a0a0a0 100%)" }} />
                      <div className="sc-label">THE NEW BORN SOLYD</div>
                    </div>
                    <div className="sc-card">
                      <div className="sc-img" style={{ background: "linear-gradient(145deg, #888 0%, #aaa 40%, #777 100%)" }} />
                      <div className="sc-label">LINCE DROP</div>
                    </div>
                    <div className="sc-card sc-card-dark">
                      <div className="sc-redeem">
                        <div className="sc-redeem-icon">
                          <svg width="28" height="28" viewBox="0 0 28 28" fill="none"><circle cx="14" cy="14" r="13" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5"/><path d="M14 9V19M9 14H19" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round"/></svg>
                        </div>
                        <div className="sc-redeem-title">REDEEM CODE</div>
                        <div className="sc-redeem-sub">CONNECT PHYSICAL TAG</div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* === ORDERS === */}
              {sidebarItem === "orders" && (
                <>
                  <style>{ordersStyles}</style>
                  <div className="oh-hero">
                    <h1 className="oh-title">Order History</h1>
                    <p className="oh-desc">View your past case acquisitions and the exclusive digital collectibles earned through the SOLYD physical-to-digital bridge.</p>
                  </div>

                  <div className="oh-sort-row">
                    <span className="oh-sort-text">SORT: NEWEST FIRST</span>
                  </div>

                  <div className="oh-list">
                    {/* Order 1 — Delivered + Collectible */}
                    <div className="oh-card">
                      <div className="oh-card-inner">
                        <div className="oh-left">
                          <div className="oh-product-img" style={{ background: "linear-gradient(135deg, #c0c0c0 0%, #e0e0e0 50%, #b0b0b0 100%)" }} />
                          <div className="oh-info">
                            <div className="oh-meta">
                              <span className="oh-order-num">ORDER #1234</span>
                              <span className="oh-status-dot oh-status-delivered" />
                              <span className="oh-status-text oh-delivered-text">DELIVERED</span>
                            </div>
                            <h3 className="oh-product-name">iPhone 15 Pro: Pudgy Penguin Edition</h3>
                            <p className="oh-date">OCT 24, 2025</p>
                          </div>
                        </div>
                        <div className="oh-right">
                          <div className="oh-collectible-img" style={{ background: "linear-gradient(135deg, #1a0a2e 0%, #2d1b4e 100%)" }}>
                            <div className="oh-collectible-icon">◈</div>
                          </div>
                          <div className="oh-collectible-info">
                            <span className="oh-collectible-label">COLLECTIBLE EARNED</span>
                            <span className="oh-collectible-name">BONK Collectible</span>
                          </div>
                          <a href="https://solscan.io" target="_blank" rel="noopener noreferrer" className="oh-arrow">
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M4 10L10 4M10 4H5M10 4V9" stroke="#999" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Order 2 — Delivered + Collectible */}
                    <div className="oh-card">
                      <div className="oh-card-inner">
                        <div className="oh-left">
                          <div className="oh-product-img" style={{ background: "linear-gradient(135deg, #c8b060 0%, #e0d090 50%, #b09840 100%)" }} />
                          <div className="oh-info">
                            <div className="oh-meta">
                              <span className="oh-order-num">ORDER #1198</span>
                              <span className="oh-status-dot oh-status-delivered" />
                              <span className="oh-status-text oh-delivered-text">DELIVERED</span>
                            </div>
                            <h3 className="oh-product-name">Seeker: MONKE Edition</h3>
                            <p className="oh-date">SEP 12, 2025</p>
                          </div>
                        </div>
                        <div className="oh-right">
                          <div className="oh-collectible-img" style={{ background: "linear-gradient(135deg, #1a0a2e 0%, #2d1b4e 100%)" }}>
                            <div className="oh-collectible-icon">◈</div>
                          </div>
                          <div className="oh-collectible-info">
                            <span className="oh-collectible-label">COLLECTIBLE EARNED</span>
                            <span className="oh-collectible-name">BONK Collectible</span>
                          </div>
                          <a href="https://solscan.io" target="_blank" rel="noopener noreferrer" className="oh-arrow">
                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M4 10L10 4M10 4H5M10 4V9" stroke="#999" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Order 3 — Processing + Pending Reveal */}
                    <div className="oh-card">
                      <div className="oh-card-inner">
                        <div className="oh-left">
                          <div className="oh-product-img" style={{ background: "linear-gradient(135deg, #7a9a6a 0%, #a0c090 50%, #6a8a5a 100%)" }} />
                          <div className="oh-info">
                            <div className="oh-meta">
                              <span className="oh-order-num">ORDER #1245</span>
                              <span className="oh-status-dot oh-status-processing" />
                              <span className="oh-status-text oh-processing-text">PROCESSING</span>
                            </div>
                            <h3 className="oh-product-name">Solana Dollar Bills</h3>
                            <p className="oh-date">DATE: NOV 01, 2024</p>
                          </div>
                        </div>
                        <div className="oh-right oh-right-pending">
                          <div className="oh-pending-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#ccc" strokeWidth="1.5" strokeDasharray="4 3"/></svg>
                          </div>
                          <div className="oh-collectible-info">
                            <span className="oh-collectible-label">TO BE ANNOUNCED</span>
                            <span className="oh-collectible-name oh-pending-name">Pending Reveal</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* === ACCOUNT === */}
              {sidebarItem === "account" && (
                <>
                  <style>{accountStyles}</style>
                  <div className="ac-hero">
                    <h1 className="ac-title">Your Account</h1>
                    <p className="ac-desc">Manage your settings and connected wallets. Your information is securely stored on-chain.</p>
                  </div>

                  <div className="ac-columns">
                    {/* Left column — Customer data */}
                    <div className="ac-left">
                      <div className="ac-field">
                        <label className="ac-label">FULL NAME</label>
                        <div className="ac-input">{MOCK_CUSTOMER.displayName}</div>
                      </div>
                      <div className="ac-field">
                        <label className="ac-label">EMAIL</label>
                        <div className="ac-input">{MOCK_CUSTOMER.emailAddress.emailAddress}</div>
                      </div>
                      <div className="ac-field-row">
                        <div className="ac-field ac-field-half">
                          <label className="ac-label">PHONE NUMBER</label>
                          <div className="ac-input">{MOCK_CUSTOMER.phoneNumber.phoneNumber}</div>
                        </div>
                        <div className="ac-field ac-field-half">
                          <label className="ac-label">LOCATION</label>
                          <div className="ac-input">{MOCK_CUSTOMER.defaultAddress.city}, {MOCK_CUSTOMER.defaultAddress.territoryCode}</div>
                        </div>
                      </div>
                    </div>

                    {/* Right column — Wallet card */}
                    <div className="ac-right">
                      <div className="ac-wallet-card">
                        <div className="ac-wallet-header">
                          <span className="ac-wallet-title">YOUR WALLET</span>
                          <span className="ac-wallet-badge">ACTIVE</span>
                        </div>
                        <div className="ac-wallet-addr-box">
                          <div className="ac-wallet-accent" />
                          <div className="ac-wallet-addr-content">
                            <div className="ac-wallet-icon">
                              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="2" y="2" width="16" height="16" rx="4" stroke="#111" strokeWidth="1.5"/><path d="M7 10H13M10 7V13" stroke="#111" strokeWidth="1.5" strokeLinecap="round"/></svg>
                            </div>
                            <div className="ac-wallet-addr-text">
                              <span className="ac-wallet-network">SOLANA NETWORK</span>
                              <span className="ac-wallet-addr">{MOCK_CUSTOMER.wallet.value.slice(0, 4)}..{MOCK_CUSTOMER.wallet.value.slice(-4)}</span>
                            </div>
                          </div>
                        </div>
                        <button className="ac-wallet-btn" onClick={() => alert("Demo — would open wallet change flow")}>
                          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M1 8H15M11 4L15 8L11 12M5 12L1 8L5 4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                          CHANGE WALLET
                        </button>
                        <p className="ac-wallet-note">We use a secure wallet connection provided by Phantom. <a href="#" className="ac-wallet-link">Learn more</a>.</p>
                      </div>
                    </div>
                  </div>
                </>
              )}

            </main>
          </div>
        </>
      )}

      {page === "wallet" && <WalletPreview />}

      <Footer onLinkClick={(link) => alert(`Demo mode — would navigate to "${link}" page`)} />
    </div>
  );
}

const dashboardStyles = `
  .db-grid {
    display: grid;
    grid-template-columns: 2fr 1fr;
    gap: 32px;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 32px;
    align-items: stretch;
  }
  .db-hero {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
  }
  .db-title {
    font-size: 42px;
    font-weight: 900;
    color: #111;
    margin: 0;
    letter-spacing: 0.02em;
    line-height: 1.1;
    text-transform: uppercase;
  }
  .db-desc {
    font-size: 15px;
    line-height: 1.65;
    color: #777;
    margin: 0;
    max-width: 480px;
  }
  .db-stat-card {
    background: #fff;
    border-radius: 8px;
    padding: 40px;
    box-shadow: 0 20px 40px rgba(26,28,28,0.06);
    border: 1px solid rgba(198,198,198,0.15);
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: flex-end;
    justify-content: center;
  }
  .db-stat-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: #999;
    text-transform: uppercase;
  }
  .db-stat-number {
    font-size: 64px;
    font-weight: 800;
    color: #111;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 700px) {
    .db-grid {
      grid-template-columns: 1fr;
      max-width: 100%;
    }
    .db-title {
      font-size: 32px;
    }
    .db-stat-card {
      align-items: flex-start;
    }
    .db-stat-number {
      font-size: 48px;
    }
  }

  /* Separator row */
  .db-separator {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 32px;
  }
  .db-sep-title {
    font-size: 13px;
    font-weight: 700;
    color: #111;
    letter-spacing: 0.04em;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .db-sep-line {
    display: none;
  }
  .db-sep-sort {
    font-size: 12px;
    font-weight: 400;
    color: #A1A1AA;
    letter-spacing: 0.03em;
    white-space: nowrap;
    flex-shrink: 0;
  }
  @media (max-width: 700px) {
    .db-separator {
      flex-direction: column;
      gap: 4px;
    }
  }
`;

const accountStyles = `
  .ac-hero {
    margin-bottom: 32px;
    text-align: left;
    max-width: 60%;
    width: 100%;
  }
  .ac-title {
    font-size: 32px;
    font-weight: 800;
    color: #111;
    margin: 0 0 10px;
    letter-spacing: -0.01em;
    font-style: italic;
  }
  .ac-desc {
    font-size: 15px;
    line-height: 1.6;
    color: #777;
    margin: 0;
    max-width: 420px;
  }

  /* Two-column layout */
  .ac-columns {
    display: flex;
    gap: 32px;
    max-width: 60%;
    width: 100%;
  }
  .ac-left {
    flex: 0 0 60%;
    display: flex;
    flex-direction: column;
    gap: 0;
  }
  .ac-right {
    flex: 0 0 40%;
  }

  /* Form fields */
  .ac-field {
    border: none;
    padding: 0;
    margin-bottom: 20px;
  }
  .ac-label {
    display: block;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #999;
    text-transform: uppercase;
    margin-bottom: 8px;
  }
  .ac-input {
    font-size: 15px;
    font-weight: 500;
    color: #111;
    padding: 14px 16px;
    background: #fff;
    border: 1px solid rgba(228,228,231,0.5);
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(228,228,231,0.5);
  }
  .ac-field-row {
    display: flex;
    gap: 16px;
  }
  .ac-field-half {
    flex: 1;
  }

  /* Wallet card */
  .ac-wallet-card {
    background: #F3F3F3;
    border-radius: 8px;
    padding: 24px;
    width: 352px;
    height: 388px;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }
  .ac-wallet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20px;
  }
  .ac-wallet-title {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #555;
    text-transform: uppercase;
  }
  .ac-wallet-badge {
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.06em;
    color: #111;
    background: #fff;
    border: 1px solid #E4E4E7;
    padding: 4px 10px;
    border-radius: 4px;
    text-transform: uppercase;
  }

  /* Wallet address box */
  .ac-wallet-addr-box {
    display: flex;
    align-items: stretch;
    background: #fff;
    border-radius: 4px;
    overflow: hidden;
    margin-bottom: 16px;
  }
  .ac-wallet-accent {
    width: 4px;
    background: #111;
    flex-shrink: 0;
  }
  .ac-wallet-addr-content {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    flex: 1;
  }
  .ac-wallet-icon {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .ac-wallet-addr-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ac-wallet-network {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #999;
    text-transform: uppercase;
  }
  .ac-wallet-addr {
    font-size: 15px;
    font-weight: 600;
    color: #111;
    font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  }

  /* Change wallet button */
  .ac-wallet-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 14px;
    background: #111;
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.05em;
    border: none;
    border-radius: 0;
    cursor: pointer;
    transition: background 0.15s;
    margin-bottom: 12px;
  }
  .ac-wallet-btn:hover {
    background: #222;
  }

  /* Note */
  .ac-wallet-note {
    font-size: 11.5px;
    line-height: 1.5;
    color: #aaa;
    margin: 0;
    text-align: center;
  }
  .ac-wallet-link {
    color: #888 !important;
    text-decoration: underline;
  }
  .ac-wallet-link:hover {
    color: #555 !important;
  }

  @media (max-width: 700px) {
    .ac-hero, .ac-columns { max-width: 100%; }
    .ac-columns {
      flex-direction: column;
    }
    .ac-left, .ac-right {
      flex: 1;
    }
    .ac-field-row {
      flex-direction: column;
      gap: 0;
    }
    .ac-wallet-card {
      width: 100%;
      height: auto;
    }
  }
`;

const ordersStyles = `
  .oh-hero {
    margin-bottom: 28px;
    text-align: left;
    max-width: 60%;
    width: 100%;
  }
  .oh-title {
    font-size: 32px;
    font-weight: 800;
    color: #111;
    margin: 0 0 10px;
    letter-spacing: -0.01em;
  }
  .oh-desc {
    font-size: 15px;
    line-height: 1.6;
    color: #777;
    margin: 0;
    max-width: 480px;
  }

  /* Sort row */
  .oh-sort-row {
    display: flex;
    justify-content: flex-end;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 16px;
  }
  .oh-sort-text {
    font-size: 12px;
    font-weight: 400;
    color: #A1A1AA;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }

  .oh-list {
    display: flex;
    flex-direction: column;
    gap: 24px;
    max-width: 60%;
    width: 100%;
  }
  .oh-card {
    background: #F3F3F3;
    border-radius: 16px;
    border: 1px solid rgba(198,198,198,0.1);
    padding: 4px;
  }
  .oh-card-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 20px;
  }

  /* Left: product image + info */
  .oh-left {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: 1;
    min-width: 0;
  }
  .oh-product-img {
    width: 100px;
    height: 100px;
    border-radius: 12px;
    flex-shrink: 0;
    background-size: cover;
    background-position: center;
  }
  .oh-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .oh-meta {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .oh-order-num {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: #999;
    text-transform: uppercase;
  }
  .oh-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .oh-status-delivered {
    background: #006D35;
  }
  .oh-status-processing {
    background: #111;
  }
  .oh-status-text {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }
  .oh-delivered-text {
    color: #006D35;
  }
  .oh-processing-text {
    color: #111;
  }
  .oh-product-name {
    font-size: 17px;
    font-weight: 700;
    color: #111;
    margin: 0;
    line-height: 1.3;
  }
  .oh-date {
    font-size: 13px;
    color: #999;
    margin: 0;
    font-weight: 500;
  }

  /* Right: collectible earned */
  .oh-right {
    display: flex;
    align-items: center;
    gap: 12px;
    background: #fff;
    border-radius: 12px;
    padding: 16px 20px;
    flex-shrink: 0;
  }
  .oh-right-pending {
    background: #F9F9F9;
  }
  .oh-collectible-img {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .oh-collectible-icon {
    color: rgba(255,255,255,0.7);
    font-size: 18px;
  }
  .oh-pending-icon {
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .oh-collectible-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .oh-collectible-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: #aaa;
    text-transform: uppercase;
  }
  .oh-collectible-name {
    font-size: 14px;
    font-weight: 600;
    color: #111;
  }
  .oh-pending-name {
    color: #bbb;
  }
  .oh-arrow {
    width: 32px;
    height: 32px;
    border-radius: 6px;
    border: 1px solid #E4E4E7;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: border-color 0.15s;
    text-decoration: none;
  }
  .oh-arrow:hover {
    border-color: #ccc;
  }

  @media (max-width: 700px) {
    .oh-hero, .oh-list, .oh-sort-row { max-width: 100%; }
    .oh-card-inner {
      flex-direction: column;
      align-items: flex-start;
    }
    .oh-left {
      flex-direction: column;
      align-items: flex-start;
    }
    .oh-right {
      width: 100%;
      justify-content: center;
    }
  }
`;

const showcaseStyles = `
  .sc-grid {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 20px;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 32px;
  }
  .sc-card {
    border-radius: 12px;
    overflow: hidden;
    position: relative;
    aspect-ratio: 1.3;
  }
  .sc-img {
    width: 100%;
    height: 100%;
    background-size: cover;
    background-position: center;
  }
  .sc-label {
    position: absolute;
    bottom: 16px;
    left: 16px;
    font-size: 13px;
    font-weight: 700;
    color: #fff;
    letter-spacing: 0.02em;
    text-shadow: 0 1px 4px rgba(0,0,0,0.4);
  }
  .sc-card-dark {
    background: #2a2a2a;
  }
  .sc-redeem {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    cursor: pointer;
  }
  .sc-redeem-icon {
    opacity: 0.5;
    margin-bottom: 2px;
  }
  .sc-redeem-title {
    font-size: 14px;
    font-weight: 800;
    color: #fff;
    letter-spacing: 0.05em;
  }
  .sc-redeem-sub {
    font-size: 11px;
    font-weight: 600;
    color: rgba(255,255,255,0.4);
    letter-spacing: 0.04em;
  }
  @media (max-width: 700px) {
    .sc-grid {
      grid-template-columns: 1fr;
      max-width: 100%;
    }
  }
`;

const collectiblesGridStyles = `
  .cg-grid {
    display: grid;
    grid-template-columns: 2fr 1fr;
    gap: 24px;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 32px;
  }

  /* Featured card (col 1-2) */
  .cg-featured {
    border-radius: 8px;
    overflow: hidden;
  }
  .cg-featured-img {
    width: 100%;
    height: 320px;
    position: relative;
    background-size: cover;
    background-position: center;
  }
  .cg-featured-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.1) 50%, transparent 100%);
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    padding: 24px;
  }
  .cg-featured-bottom {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
  }
  .cg-featured-left {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cg-edition-badge {
    display: inline-block;
    align-self: flex-start;
    padding: 5px 12px;
    border-radius: 12px;
    background: #006D35;
    color: #fff;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    margin-bottom: 4px;
  }
  .cg-featured-title {
    font-size: 22px;
    font-weight: 800;
    color: #fff;
    margin: 0;
    letter-spacing: 0.01em;
  }
  .cg-featured-date {
    font-size: 13px;
    color: rgba(255,255,255,0.6);
    margin: 0;
    font-weight: 500;
  }
  .cg-arrow-btn {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: #fff;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.15s, background 0.15s;
    flex-shrink: 0;
  }
  .cg-arrow-btn:hover {
    background: #f0f0f0;
    transform: translateY(-1px);
  }

  /* Next Drop card (col 3) */
  .cg-next {
    background: #fff;
    border-radius: 8px;
    padding: 24px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    text-align: left;
  }
  .cg-next-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #999;
    text-transform: uppercase;
    margin: 0 0 8px;
  }
  .cg-next-title {
    font-size: 20px;
    font-weight: 800;
    color: #111;
    margin: 0 0 8px;
    letter-spacing: 0.01em;
  }
  .cg-next-desc {
    font-size: 13.5px;
    line-height: 1.55;
    color: #777;
    margin: 0 0 20px;
  }
  .cg-next-bar {
    width: 100%;
    height: 6px;
    background: #E8E8E8;
    border-radius: 3px;
    overflow: hidden;
  }
  .cg-next-bar-fill {
    height: 100%;
    background: #006D35;
    border-radius: 3px;
    transition: width 0.4s ease-out;
  }
  .cg-next-bar-info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 8px;
  }
  .cg-next-bar-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.05em;
    color: #999;
    text-transform: uppercase;
  }
  .cg-next-bar-pct {
    font-size: 12px;
    font-weight: 700;
    color: #111;
    font-variant-numeric: tabular-nums;
  }

  @media (max-width: 700px) {
    .cg-grid {
      grid-template-columns: 1fr;
      max-width: 100%;
    }
    .cg-featured-img {
      height: 240px;
    }
  }
`;

const rewardsGridStyles = `
  /* Sort row */
  .rw-sort-row {
    display: flex;
    justify-content: flex-end;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 16px;
  }
  .rw-sort-text {
    font-size: 12px;
    font-weight: 400;
    color: #A1A1AA;
    letter-spacing: 0.03em;
    white-space: nowrap;
  }

  .rw-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 32px;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 32px;
  }
  .rw-card {
    border-radius: 16px;
    border: 1px solid rgba(198,198,198,0.15);
    box-shadow: 0 20px 40px rgba(26,28,28,0.06);
    background: #fff;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .rw-img {
    height: 200px;
    position: relative;
    background-size: cover;
    background-position: center;
  }
  .rw-badge {
    position: absolute;
    top: 14px;
    left: 14px;
    padding: 5px 12px;
    border-radius: 6px;
    background: rgba(255,255,255,0.15);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255,255,255,0.2);
    color: #fff;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .rw-badge-dark {
    background: rgba(0,0,0,0.3);
    border-color: rgba(255,255,255,0.1);
  }
  .rw-body {
    padding: 24px;
    display: flex;
    flex-direction: column;
    flex: 1;
  }
  .rw-name {
    font-size: 20px;
    font-weight: 700;
    color: #111;
    margin: 0 0 8px;
    line-height: 1.3;
  }
  .rw-desc {
    font-size: 13.5px;
    line-height: 1.6;
    color: #777;
    margin: 0;
    flex: 1;
  }
  .rw-divider {
    height: 1px;
    background: #E4E4E7;
    margin: 20px 0 16px;
  }
  .rw-footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
  }
  .rw-eligibility {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .rw-elig-label {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: #aaa;
    text-transform: uppercase;
  }
  .rw-elig-value {
    font-size: 13px;
    font-weight: 600;
    color: #111;
  }
  .rw-order-btn {
    padding: 10px 20px;
    background: #18181B;
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: background 0.15s;
  }
  .rw-order-btn:hover {
    background: #2a2a2d;
  }
  .rw-order-btn-dark {
    background: #555;
  }
  .rw-order-btn-dark:hover {
    background: #666;
  }
  @media (max-width: 700px) {
    .rw-grid {
      grid-template-columns: 1fr;
      max-width: 100%;
    }
  }
`;

const claimRewardsStyles = `
  .cr-box {
    background: #F0F0F0;
    border: 1px solid rgba(198,198,198,0.15);
    border-radius: 8px;
    box-shadow: 0 20px 40px rgba(26,28,28,0.06);
    padding: 32px;
    margin: 0 auto 24px;
    max-width: 60%;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6.8px;
  }
  .cr-left {
    display: flex;
    flex-direction: column;
    gap: 6.8px;
    flex: 1;
    min-width: 0;
  }
  .cr-title {
    font-size: 22px;
    font-weight: 700;
    color: #111;
    margin: 0;
    line-height: 1.3;
  }
  .cr-desc {
    font-size: 14px;
    line-height: 1.6;
    color: #666;
    margin: 0;
  }
  .cr-btn {
    padding: 12px 32px;
    background: #18181B;
    color: #fff;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.05em;
    border: none;
    border-radius: 8px;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: background 0.15s;
  }
  .cr-btn:hover {
    background: #2a2a2d;
  }
  @media (max-width: 520px) {
    .cr-box {
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
    }
    .cr-btn {
      width: 100%;
      text-align: center;
    }
  }
`;

const vipOverrideStyles = `
  /* Layout: sidebar + main content */
  .vip-layout {
    display: flex;
    min-height: calc(100dvh - 64px);
  }
  .vip-main {
    margin-left: 250px;
    flex: 1;
    min-width: 0;
    padding: 32px 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  /* VIP Hero header */
  .vr-hero {
    margin-bottom: 28px;
    text-align: left;
    max-width: 60%;
    width: 100%;
  }
  .vr-title {
    font-size: 28px;
    font-weight: 800;
    color: #111;
    margin: 0 0 8px;
    letter-spacing: -0.01em;
  }
  .vr-desc {
    font-size: 15px;
    line-height: 1.6;
    color: #777;
  }

  /* Override VipClient dark theme to white */
  .vip-main .vipRoot {
    background: #fff !important;
    color: #111 !important;
    color-scheme: light !important;
    padding: 0 !important;
    min-height: auto !important;
    max-width: 60%;
    width: 100%;
  }

  /* Hide VipClient built-in header, tabs, profile hero, and old progress tracker */
  .vip-main .vipTop {
    display: none !important;
  }
  .vip-main .vipTabs {
    display: none !important;
  }
  .vip-main .vipHero {
    display: none !important;
  }
  .vip-main .progressTracker {
    display: none !important;
  }

  /* Cards */
  .vip-main .vipCard {
    background: #FAFAFA !important;
    border: 1px solid #E4E4E7 !important;
    border-radius: 8px !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    color: #111 !important;
  }
  .vip-main .vipName {
    color: #111 !important;
  }
  .vip-main .vipMeta {
    color: #666 !important;
  }
  .vip-main .vipMeta .chip {
    background: #E4E4E7 !important;
    border-color: #D4D4D8 !important;
    color: #333 !important;
  }
  .vip-main .dot {
    background: #ccc !important;
  }
  .vip-main .muted {
    color: #888 !important;
    opacity: 1 !important;
  }
  .vip-main .miniStat {
    background: #fff !important;
    border: 1px solid #E4E4E7 !important;
    border-radius: 8px !important;
  }
  .vip-main .miniLabel {
    color: #999 !important;
    opacity: 1 !important;
  }
  .vip-main .miniValue {
    color: #111 !important;
  }
  .vip-main .avatar,
  .vip-main .avatarFallback {
    border-color: #E4E4E7 !important;
    background: #E4E4E7 !important;
    color: #555 !important;
  }

  /* Buttons */
  .vip-main .btn {
    background: #111 !important;
    color: #fff !important;
    border: none !important;
    border-radius: 0 !important;
  }
  .vip-main .btn:hover {
    background: #222 !important;
  }
  .vip-main .btnGhost {
    background: transparent !important;
    color: #666 !important;
    border: 1px solid #E4E4E7 !important;
  }

  /* Segmented filter */
  .vip-main .seg {
    border-color: #E4E4E7 !important;
  }
  .vip-main .segOn {
    background: #111 !important;
    color: #fff !important;
  }
  .vip-main .segOff {
    background: #fff !important;
    color: #666 !important;
    border-color: #E4E4E7 !important;
  }

  /* NFT cards */
  .vip-main .nftCard {
    background: #fff !important;
    border: 1px solid #E4E4E7 !important;
    color: #111 !important;
  }
  .vip-main .nftName {
    color: #111 !important;
  }
  .vip-main .nftOrder {
    color: #888 !important;
  }

  /* Notice */
  .vip-main .vipNotice {
    border-color: #E4E4E7 !important;
    background: #FAFAFA !important;
    color: #111 !important;
  }
  .vip-main .vipNotice.ok {
    border-color: rgba(34,197,94,.3) !important;
    background: rgba(34,197,94,.06) !important;
  }
  .vip-main .vipNotice.err {
    border-color: rgba(239,68,68,.3) !important;
    background: rgba(239,68,68,.06) !important;
  }

  /* Text overrides */
  .vip-main h2, .vip-main .h2 {
    color: #111 !important;
  }
  .vip-main a {
    color: #111 !important;
  }
  .vip-main input, .vip-main select {
    background: #fff !important;
    border: 1px solid #E4E4E7 !important;
    color: #111 !important;
  }

  @media (max-width: 768px) {
    .vip-main {
      margin-left: 0;
      padding: 20px 16px;
    }
    .vip-main .vipRoot,
    .vr-hero,
    .mp-bar,
    .cr-box,
    .rw-sort-row,
    .rw-grid,
    .db-grid,
    .db-separator,
    .cg-grid,
    .sc-grid,
    .oh-hero,
    .oh-sort-row,
    .oh-list,
    .ac-hero,
    .ac-columns {
      max-width: 95% !important;
    }
  }
`;

const demoBarStyles = `
  .demoBar {
    position: sticky;
    top: 64px;
    z-index: 9998;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 24px;
    background: #FFFBE6;
    border-bottom: 1px solid #F0E6B0;
  }
  .demoBarLabel {
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: #B8860B;
    margin-right: 6px;
    padding: 2px 7px;
    border-radius: 4px;
    background: rgba(184,134,11,0.1);
    border: 1px solid rgba(184,134,11,0.2);
  }
  .demoBarTab {
    padding: 4px 12px;
    border-radius: 6px;
    border: 1px solid #e5e5e5;
    background: #fff;
    color: #666;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
  }
  .demoBarTab:hover {
    border-color: #ccc;
    color: #333;
  }
  .demoBarTabActive {
    background: #111 !important;
    color: #fff !important;
    border-color: #111 !important;
  }
  .demoBarToggle {
    font-size: 11px;
    color: #888;
    display: flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    user-select: none;
  }
  .demoBarToggle input {
    accent-color: #111;
  }
  @media (max-width: 640px) {
    .demoBar { top: 56px; padding: 6px 16px; }
  }
`;