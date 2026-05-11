"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import { useLang } from "@/i18n";
import VipTour, { hasCompletedTour, markTourCompleted, type TourStep } from "@/components/VipTour";
import {
  showcaseCards,
  WELCOME_VIDEO_URL,
  getYouTubeEmbedUrl,
  events,
} from "@/data/vip-content";

// ============================================
// TYPES
// ============================================

type Money = { amount: string; currencyCode: string } | null;

type LineItem = {
  id: string;
  name: string;
  quantity: number;
  image: { url: string; altText: string | null } | null;
  totalPrice: Money;
  variantTitle: string | null;
  sku: string | null;
};

type OrderNode = {
  id: string;
  name: string;
  processedAt: string;
  totalPrice: Money;
  /** OrderFinancialStatus enum (e.g. PAID, PENDING, REFUNDED). */
  financialStatus?: string | null;
  /** Connection of fulfillments — used to derive whether the order is fulfilled. */
  fulfillments?: { nodes: Array<{ status: string }> } | null;
  mintData: { value: string | null } | null;
  lineItems: { nodes: LineItem[] } | null;
};

type Customer = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  imageUrl: string | null;
  emailAddress: { emailAddress: string } | null;
  phoneNumber: { phoneNumber: string } | null;
  defaultAddress: {
    city: string | null;
    zoneCode: string | null;
    territoryCode: string | null;
  } | null;
  wallet: { value: string | null } | null;
  orders: { nodes: OrderNode[] } | null;
};

type MintData = {
  sku?: string;
  mint_status: "unclaimed" | "in_progress" | "minted" | "failed";
  wallet_address?: string;
  asset_id?: string;
  txn_hash?: string;
  claimed_at?: string;
  attempts?: number;
  last_error?: string;
};

type SbtStatuses = Record<string, Record<string, MintData>>;

type ChainNft = {
  assetId: string;
  name: string;
  symbol: string;
  description: string | null;
  image: string | null;
  animationUrl: string | null;
  jsonUri: string;
  compressed: boolean;
  tree: string;
  owner: string;
  frozen: boolean;
  collection: string | null;
  burnt: boolean;
};

// Legacy SBT types (from Heroku Admin API)
type LegacyOrderData = {
  orderId: string;
  orderName: string;
  orderDate: string;
  customerWallet: string | null;
  assetIds: string[];
  lineItems: Array<{
    id: string;
    name: string;
    sku: string | null;
    variantTitle: string | null;
    image: { url: string; altText: string | null } | null;
  }>;
};

type LegacyNft = {
  assetId: string;
  name: string;
  image: string | null;
  animationUrl: string | null;
  owner: string | null;
  orderName: string;
  orderDate: string;
  customerWallet: string;
  lineItemName: string | null;
};

// ============================================
// TIER SYSTEM
// ============================================

type TierName = "none" | "silver" | "purple" | "plasma";

type TierInfo = {
  tier: TierName;
  displayName: string;
  casesHeld: number;
  casesForNext: number | null;
  nextTierName: string | null;
  casesToNext: number;
  progress: number; // 0–100
};

// ============================================
// HELPERS
// ============================================

const REQUEST_DELAY = 300;
// All NFTs (legacy and new-system) live on Solana mainnet. Solana Explorer
// gives the cleanest result for both compressed and standard NFTs.
const EXPLORER_BASE = "https://explorer.solana.com/address";

function formatDate(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Normalize a product/NFT name for comparison.
 * Strips the model tag after " - " (e.g. "- SOLANA SEEKER", "- Solana Seeker")
 * and common suffixes like "Phone Case" / "Case".
 * "Camoflower Phone Case - SOLANA SEEKER" -> "camoflower"
 * "Bibi The Baguette Phone Case"          -> "bibi the baguette"
 * "Kumeka Team Phone Case - Solana Seeker"-> "kumeka team"
 */
function normalizeName(raw: string): string {
  let n = raw.trim().toLowerCase();
  const dashIdx = n.lastIndexOf(" - ");
  if (dashIdx > 0) n = n.slice(0, dashIdx).trim();
  n = n.replace(/\s*phone\s*case\s*$/i, "").trim();
  n = n.replace(/\s*case\s*$/i, "").trim();
  return n;
}

/** Check if two names match after normalization (either one starts with the other) */
function namesMatch(a: string, b: string): boolean {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return false;
  return na === nb || na.startsWith(nb) || nb.startsWith(na);
}

/**
 * Strip the marketing suffix off a product title.
 * "Born Solyd Phone Case - Solana Seeker" -> "Born Solyd"
 * Removes "Phone Case" / "Case" tails and the trailing " - <model>" segment.
 */
function displayProductName(raw: string): string {
  let n = raw.trim();
  const lower = n.toLowerCase();
  const phoneIdx = lower.indexOf(" phone case");
  if (phoneIdx > 0) n = n.slice(0, phoneIdx).trim();
  const dashIdx = n.lastIndexOf(" - ");
  if (dashIdx > 0) n = n.slice(0, dashIdx).trim();
  n = n.replace(/\s*case\s*$/i, "").trim();
  return n || raw;
}

function computeTierInfo(n: number): TierInfo {
  if (n >= 15) return { tier: "plasma", displayName: "Plasma", casesHeld: n, casesForNext: null, nextTierName: null, casesToNext: 0, progress: 100 };
  if (n >= 5)  return { tier: "purple", displayName: "Amethyst", casesHeld: n, casesForNext: 15, nextTierName: "Plasma", casesToNext: 15 - n, progress: Math.round((n / 15) * 100) };
  if (n >= 1)  return { tier: "silver", displayName: "Silver", casesHeld: n, casesForNext: 5, nextTierName: "Amethyst", casesToNext: 5 - n, progress: Math.round((n / 5) * 100) };
  return { tier: "none", displayName: "—", casesHeld: 0, casesForNext: 1, nextTierName: "Silver", casesToNext: 1, progress: 0 };
}

// ============================================
// TIER BADGE SVG COMPONENTS
// ============================================

function SilverBadge({ size = 80 }: { size?: number }) {
  const h = Math.round(size * 1.22);
  return (
    <svg width={size} height={h} viewBox="0 0 100 122" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tb-sg-out" x1="10" y1="5" x2="90" y2="117" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6E6E6"/>
          <stop offset="28%" stopColor="#F8F8F8"/>
          <stop offset="55%" stopColor="#C4C4C4"/>
          <stop offset="80%" stopColor="#DCDCDC"/>
          <stop offset="100%" stopColor="#A4A4A4"/>
        </linearGradient>
        <linearGradient id="tb-sg-mid" x1="20" y1="10" x2="80" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D2D2D2"/>
          <stop offset="50%" stopColor="#F0F0F0"/>
          <stop offset="100%" stopColor="#BABABA"/>
        </linearGradient>
        <linearGradient id="tb-sg-in" x1="30" y1="18" x2="70" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAFAFA"/>
          <stop offset="100%" stopColor="#EBEBEB"/>
        </linearGradient>
      </defs>
      <polygon points="30,2 70,2 98,26 98,96 70,120 30,120 2,96 2,26" fill="url(#tb-sg-out)"/>
      <polygon points="33,8 67,8 92,30 92,92 67,114 33,114 8,92 8,30" fill="url(#tb-sg-mid)"/>
      <polygon points="36,17 64,17 82,36 82,86 64,105 36,105 18,86 18,36" fill="url(#tb-sg-in)"/>
      {([[33,11],[67,11],[92,31],[92,91],[67,113],[33,113],[8,91],[8,31]] as [number,number][]).map(([cx,cy],i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill="#D4D4D4" stroke="#A8A8A8" strokeWidth="0.7"/>
      ))}
    </svg>
  );
}

function PurpleBadge({ size = 80 }: { size?: number }) {
  const h = Math.round(size * 1.18);
  return (
    <svg width={size} height={h} viewBox="0 0 110 130" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tb-pg-out" x1="5" y1="5" x2="105" y2="125" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E8E8E8"/>
          <stop offset="35%" stopColor="#F5F5F5"/>
          <stop offset="65%" stopColor="#CECECE"/>
          <stop offset="100%" stopColor="#B2B2B2"/>
        </linearGradient>
        <linearGradient id="tb-pg-purp" x1="15" y1="10" x2="95" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B07AEA"/>
          <stop offset="100%" stopColor="#7B3FC4"/>
        </linearGradient>
        <linearGradient id="tb-pg-in" x1="25" y1="20" x2="85" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F8F8F8"/>
          <stop offset="100%" stopColor="#EEEEEE"/>
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="106" height="126" rx="26" fill="url(#tb-pg-out)"/>
      <rect x="9" y="9" width="92" height="112" rx="20" fill="url(#tb-pg-purp)"/>
      <rect x="16" y="16" width="78" height="98" rx="15" fill="url(#tb-pg-out)"/>
      <rect x="22" y="22" width="66" height="86" rx="11" fill="url(#tb-pg-in)"/>
      {([[55,12],[97,36],[97,94],[55,118],[13,94],[13,36]] as [number,number][]).map(([cx,cy],i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill="#D4D4D4" stroke="#A8A8A8" strokeWidth="0.7"/>
      ))}
    </svg>
  );
}

function PlasmaBadge({ size = 80 }: { size?: number }) {
  const h = Math.round(size * 1.2);
  return (
    <svg width={size} height={h} viewBox="0 0 110 132" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="tb-pl-out" x1="5" y1="5" x2="105" y2="127" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6E6E6"/>
          <stop offset="40%" stopColor="#F4F4F4"/>
          <stop offset="70%" stopColor="#D0D0D0"/>
          <stop offset="100%" stopColor="#B6B6B6"/>
        </linearGradient>
        <linearGradient id="tb-pl-tl" x1="0" y1="0" x2="55" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4A6ED4"/>
          <stop offset="100%" stopColor="#7B3FC4" stopOpacity="0.7"/>
        </linearGradient>
        <linearGradient id="tb-pl-tr" x1="110" y1="0" x2="55" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3A5EC4"/>
          <stop offset="100%" stopColor="#6B4FC4" stopOpacity="0.65"/>
        </linearGradient>
        <linearGradient id="tb-pl-bl" x1="0" y1="132" x2="55" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5A7EE4"/>
          <stop offset="100%" stopColor="#8B5FD4" stopOpacity="0.65"/>
        </linearGradient>
        <linearGradient id="tb-pl-br" x1="110" y1="132" x2="55" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4A6ED4"/>
          <stop offset="100%" stopColor="#7A5EC4" stopOpacity="0.6"/>
        </linearGradient>
        <radialGradient id="tb-pl-center" cx="55" cy="66" r="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF"/>
          <stop offset="100%" stopColor="#F2F2F2"/>
        </radialGradient>
      </defs>
      {/* Outer organic wavy shield */}
      <path d="M55,3 C76,1 98,14 106,34 C116,58 110,82 100,100 C88,120 74,130 55,131 C36,130 22,120 10,100 C0,82 -6,58 4,34 C12,14 34,1 55,3 Z" fill="url(#tb-pl-out)"/>
      {/* Inner background */}
      <path d="M55,13 C73,11 91,23 97,42 C105,63 100,83 91,99 C81,115 69,124 55,125 C41,124 29,115 19,99 C10,83 5,63 13,42 C19,23 37,11 55,13 Z" fill="#F8F8F8"/>
      {/* Top-left plasma energy */}
      <path d="M13,42 C19,23 37,11 55,13 L44,58 C38,62 24,56 13,42 Z" fill="url(#tb-pl-tl)" opacity="0.85"/>
      {/* Top-right plasma energy */}
      <path d="M55,13 C73,11 91,23 97,42 L66,58 C60,62 56,54 55,13 Z" fill="url(#tb-pl-tr)" opacity="0.85"/>
      {/* Bottom-left plasma energy */}
      <path d="M19,99 C29,115 41,124 55,125 L44,80 C38,76 22,84 19,99 Z" fill="url(#tb-pl-bl)" opacity="0.8"/>
      {/* Bottom-right plasma energy */}
      <path d="M55,125 C69,124 81,115 91,99 C88,84 72,76 66,80 L55,125 Z" fill="url(#tb-pl-br)" opacity="0.8"/>
      {/* White center oval */}
      <ellipse cx="55" cy="66" rx="28" ry="34" fill="url(#tb-pl-center)"/>
      {([[55,10],[100,38],[103,96],[55,129],[7,96],[10,38]] as [number,number][]).map(([cx,cy],i) => (
        <circle key={i} cx={cx} cy={cy} r="3.2" fill="#D0D0D0" stroke="#A0A0A0" strokeWidth="0.7"/>
      ))}
    </svg>
  );
}

function TierBadgeIcon({ tier, size = 72 }: { tier: TierName; size?: number }) {
  if (tier === "silver") return <SilverBadge size={size} />;
  if (tier === "purple") return <PurpleBadge size={size} />;
  if (tier === "plasma") return <PlasmaBadge size={size} />;
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: "#E4E4E7", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="#aaa" strokeWidth="1.5" strokeDasharray="4 3"/>
      </svg>
    </div>
  );
}

async function solydCall(
  path: string,
  body?: Record<string, unknown>,
  method: "POST" | "GET" = "POST"
): Promise<Record<string, unknown> | null> {
  const res = await fetch("/api/solyd" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const errorMsg =
      (json?.error as string) ||
      (json?.message as string) ||
      "Request failed (" + res.status + ")";
    throw new Error(errorMsg);
  }
  return json;
}

function getLineItemStatus(
  sbtStatuses: SbtStatuses,
  orderId: string,
  lineItemId: string,
  lineItemSku: string | null = null
): MintData | null {
  const orderSbt = sbtStatuses[orderId];
  if (!orderSbt) return null;
  return findMintData(orderSbt, lineItemId, lineItemSku);
}

/**
 * Extract the trailing numeric portion of a Shopify GID.
 * "gid://shopify/LineItem/18357579153747" -> "18357579153747"
 * "18357579153747" -> "18357579153747"
 * Returns null if no digits found.
 */
function extractNumericId(gidOrId: string | null | undefined): string | null {
  if (!gidOrId) return null;
  const m = gidOrId.match(/(\d+)(?!.*\d)/);
  return m ? m[1] : null;
}

/**
 * Look up a line item's MintData. The Customer Account API and the
 * Admin API can return different `id` shapes for the same line item
 * (different GID prefixes / numeric subdomains), so we try several
 * fallbacks before giving up:
 *   1. Direct map hit on `li.id`.
 *   2. Match by trailing numeric id (any key whose digits match).
 *   3. Match by SKU.
 */
function findMintData(
  orderSbt: Record<string, MintData>,
  liId: string,
  liSku: string | null
): MintData | null {
  if (!orderSbt) return null;

  const direct = orderSbt[liId];
  if (direct) return direct;

  const liNumeric = extractNumericId(liId);
  if (liNumeric) {
    for (const [key, value] of Object.entries(orderSbt)) {
      if (extractNumericId(key) === liNumeric) return value;
    }
  }

  if (liSku) {
    for (const value of Object.values(orderSbt)) {
      if (value?.sku && value.sku === liSku) return value;
    }
  }

  return null;
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function VipDashboard({ customer }: { customer: Customer }) {
  const { t } = useLang();
  const [sidebarItem, setSidebarItem] = useState(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.replace("#", "");
      if (["rewards", "dashboard", "orders", "account"].includes(hash)) {
        return hash;
      }
    }
    return "dashboard";
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [showWelcomeCard, setShowWelcomeCard] = useState(false);

  // Start tour on first visit — desktop only (sidebar visible at >768px)
  // On mobile, show a welcome card instead
  useEffect(() => {
    if (!hasCompletedTour()) {
      const isDesktop = window.innerWidth > 768;
      if (isDesktop) {
        const timer = setTimeout(() => setShowTour(true), 800);
        return () => clearTimeout(timer);
      } else {
        setShowWelcomeCard(true);
      }
    }
  }, []);

  // Tour content is sourced from Notion via translations.ts (tour.s1 .. tour.s9).
  // Step → screen + spotlight wiring lives here; copy lives in i18n.
  const tourSteps: TourStep[] = [
    {
      title: t("tour.s1.title"),
      description: t("tour.s1.desc"),
      page: "dashboard",
      position: "center",
    },
    {
      selector: "[data-tour='sidebar-nav']",
      title: t("tour.s2.title"),
      description: t("tour.s2.desc"),
      page: "dashboard",
      position: "right",
    },
    {
      selector: "[data-tour='dashboard-stats']",
      title: t("tour.s3.title"),
      description: t("tour.s3.desc"),
      page: "dashboard",
      position: "left",
    },
    {
      selector: "[data-tour='dashboard-news']",
      title: t("tour.s4.title"),
      description: t("tour.s4.desc"),
      page: "dashboard",
      position: "left",
    },
    {
      selectors: [
        "[data-tour='orders-hero']",
        "[data-tour='orders-list'] > .oh-card:first-child",
      ],
      title: t("tour.s5.title"),
      description: t("tour.s5.desc"),
      page: "orders",
      position: "bottom",
    },
    {
      selectors: [
        "[data-tour='account-tier-status']",
        "[data-tour='account-tier-cards']",
      ],
      title: t("tour.s6.title"),
      description: t("tour.s6.desc"),
      page: "account",
      position: "left",
    },
    {
      selector: "[data-tour='account-wallet']",
      title: t("tour.s7.title"),
      description: t("tour.s7.desc"),
      page: "account",
      position: "left",
    },
    {
      selectors: [
        "[data-tour='rewards-hero']",
        "[data-tour='rewards-grid'] > .rw-card:first-child",
      ],
      title: t("tour.s8.title"),
      description: t("tour.s8.desc"),
      page: "rewards",
      position: "left",
    },
    {
      selector: "[data-tour='rewards-claim']",
      title: t("tour.s9.title"),
      description: t("tour.s9.desc"),
      page: "rewards",
      position: "left",
    },
  ];

  // Sync sidebar selection to URL hash so refresh stays on same page
  useEffect(() => {
    window.location.hash = sidebarItem;
  }, [sidebarItem]);

  // On mount + hash changes: read hash and update sidebar
  // (covers: returning from /wallet, direct URL, refresh, popstate)
  useEffect(() => {
    const readHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (["rewards", "dashboard", "orders", "account"].includes(hash)) {
        setSidebarItem((prev) => (prev !== hash ? hash : prev));
      }
    };
    // Check immediately on mount (SSR hydration may have missed the hash)
    readHash();
    window.addEventListener("hashchange", readHash);
    window.addEventListener("popstate", readHash);
    return () => {
      window.removeEventListener("hashchange", readHash);
      window.removeEventListener("popstate", readHash);
    };
  }, []);

  // Wallet
  const wallet = customer.wallet?.value ?? "";

  // Parse SBT statuses from server-fetched mintData
  const [sbtStatuses, setSbtStatuses] = useState<SbtStatuses>(() => {
    const statuses: SbtStatuses = {};
    for (const order of customer.orders?.nodes ?? []) {
      if (order.mintData?.value) {
        try {
          statuses[order.id] = JSON.parse(order.mintData.value) as Record<string, MintData>;
        } catch {
          statuses[order.id] = {};
        }
      } else {
        statuses[order.id] = {};
      }
    }
    return statuses;
  });

  // Chain NFT data (fetched from Helius for minted items)
  const [chainNfts, setChainNfts] = useState<ChainNft[]>([]);
  // True until the first /api/solyd/nfts call settles (or returns early
  // because there are no minted asset ids). Used to gate the Claim Your
  // Rewards banner so we don't briefly tell the user they have N
  // collectibles to mint before chain data has actually been loaded.
  const [chainNftsLoading, setChainNftsLoading] = useState(true);

  // Ref to always have latest sbtStatuses (avoids stale closure in setTimeout/effects)
  const sbtStatusesRef = useRef(sbtStatuses);
  useEffect(() => {
    sbtStatusesRef.current = sbtStatuses;
  }, [sbtStatuses]);

  // Merge a list of new-system chain NFTs into `chainNfts` without
  // wiping existing entries (legacy entries live in the same state).
  const mergeChainNfts = useCallback((incoming: ChainNft[]) => {
    if (incoming.length === 0) return;
    setChainNfts((prev) => {
      const byId = new Map(prev.map((n) => [n.assetId, n]));
      for (const nft of incoming) byId.set(nft.assetId, nft);
      return Array.from(byId.values());
    });
  }, []);

  // Load chain NFTs for all minted asset IDs.
  // - Replaces the old "setChainNfts(replace)" with a merge so legacy
  //   entries that loadLegacy populated stay around.
  // - Runs a delayed retry pass for any assetId the route reported as
  //   failed, so transient Helius RPC blips don't leave a row stuck on
  //   the placeholder image/title.
  const loadChainNfts = useCallback(async () => {
    const current = sbtStatusesRef.current;
    const assetIds: string[] = [];
    for (const orderStatuses of Object.values(current)) {
      for (const data of Object.values(orderStatuses)) {
        if (data.mint_status === "minted" && data.asset_id) {
          assetIds.push(data.asset_id);
        }
      }
    }
    if (assetIds.length === 0) {
      setChainNftsLoading(false);
      return;
    }


    try {
      const result = await solydCall("/nfts", { assetIds });
      if (!result || !result.success || !Array.isArray(result.nfts)) {
        return;
      }

      const nfts = result.nfts as ChainNft[];
      const failed = (result.failed as Array<{ assetId: string; error: string }> | undefined) || [];
      const requested = (result.requested as number | undefined) ?? assetIds.length;

      mergeChainNfts(nfts);

      const missingIds: string[] = failed.map((f) => f.assetId);
      // Also catch any IDs that are silently absent from the nfts array
      // even though the route didn't list them in `failed`.
      const returnedSet = new Set(nfts.map((n) => n.assetId));
      for (const id of assetIds) {
        if (!returnedSet.has(id) && !missingIds.includes(id)) {
          missingIds.push(id);
        }
      }
      if (missingIds.length === 0) return;

      setTimeout(async () => {
        try {
          const retry = await solydCall("/nfts", { assetIds: missingIds });
          if (retry && retry.success && Array.isArray(retry.nfts) && retry.nfts.length > 0) {
            mergeChainNfts(retry.nfts as ChainNft[]);
          } else {
          }
        } catch (err) {
        }
      }, 3000);
    } catch (err) {
    } finally {
      setChainNftsLoading(false);
    }
  }, [mergeChainNfts]);

  // Load chain NFTs on mount
  useEffect(() => {
    loadChainNfts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Legacy NFTs state
  const [legacyNfts, setLegacyNfts] = useState<LegacyNft[]>([]);
  const [legacyLoading, setLegacyLoading] = useState(true);

  // Load legacy orders from Heroku (Admin API has customAttributes with minted_nfts)
  const loadLegacy = useCallback(async () => {
    const orderNames = orders.map((o) => o.name).filter(Boolean);
    if (orderNames.length === 0) {
      setLegacyLoading(false);
      return;
    }

    try {
      const orderRes = await solydCall("/legacy/orders", { orderNames });
      if (!orderRes?.success || !Array.isArray(orderRes.orders) || orderRes.orders.length === 0) {
        return;
      }
      const legacyOrders = orderRes.orders as LegacyOrderData[];

      // Collect all asset IDs
      const allAssetIds: string[] = [];
      for (const lo of legacyOrders) {
        if (Array.isArray(lo.assetIds)) {
          for (const id of lo.assetIds) {
            if (typeof id === "string" && id.length > 0) allAssetIds.push(id);
          }
        }
      }

      // Helper: call /api/solyd/nfts/legacy for a set of IDs and return a map
      // of assetId → resolved chain data. Resolves animation_url + image from
      // json_uri when DAS didn't already include them.
      type ChainEntry = {
        name: string;
        image: string | null;
        animationUrl: string | null;
        owner: string | null;
      };
      async function fetchChainData(ids: string[]): Promise<Map<string, ChainEntry>> {
        const out = new Map<string, ChainEntry>();
        if (ids.length === 0) return out;
        const res = await fetch("/api/solyd/nfts/legacy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assetIds: ids }),
        });
        const data = await res.json();
        if (!data.success || !Array.isArray(data.nfts)) return out;
        for (const nft of data.nfts) {
          let animUrl = nft.animationUrl || null;
          let imgUrl = nft.image || null;
          if (!animUrl && nft.jsonUri) {
            try {
              const metaRes = await fetch(nft.jsonUri);
              if (metaRes.ok) {
                const meta = await metaRes.json();
                animUrl = meta.animation_url || null;
                if (!imgUrl && meta.image) imgUrl = meta.image;
              }
            } catch { /* metadata fetch failed */ }
          }
          out.set(nft.assetId, {
            name: nft.name,
            image: imgUrl,
            animationUrl: animUrl,
            owner: nft.owner,
          });
        }
        return out;
      }

      // Fetch chain data for legacy NFTs (first pass)
      let chainMap = new Map<string, ChainEntry>();
      if (allAssetIds.length > 0) {
        try {
          chainMap = await fetchChainData(allAssetIds);
        } catch (err) {
        }
      }

      // Merge order data with chain data
      const mapped: LegacyNft[] = [];
      for (const lo of legacyOrders) {
        if (!Array.isArray(lo.assetIds)) continue;
        for (let i = 0; i < lo.assetIds.length; i++) {
          const assetId = lo.assetIds[i];
          if (!assetId) continue;
          const chain = chainMap.get(assetId);
          const matchedLi = lo.lineItems[i] || null;
          mapped.push({
            assetId,
            name: chain?.name || matchedLi?.name || "Legacy SBT",
            image: chain?.image || matchedLi?.image?.url || null,
            animationUrl: chain?.animationUrl || null,
            owner: chain?.owner || null,
            orderName: lo.orderName,
            orderDate: lo.orderDate,
            customerWallet: lo.customerWallet || "Unknown",
            lineItemName: matchedLi?.name || null,
          });
        }
      }
      setLegacyNfts(mapped);

      // Helper: merge chain entries into the global chainNfts state.
      const mergeIntoChainNfts = (entries: Map<string, ChainEntry>) => {
        if (entries.size === 0) return;
        setChainNfts((prev) => {
          const byId = new Map(prev.map((n) => [n.assetId, n]));
          for (const [assetId, data] of entries) {
            const existing = byId.get(assetId);
            byId.set(assetId, {
              assetId,
              name: data.name || existing?.name || "Legacy SBT",
              symbol: existing?.symbol || "",
              description: existing?.description || null,
              image: data.image || existing?.image || null,
              animationUrl: data.animationUrl || existing?.animationUrl || null,
              jsonUri: existing?.jsonUri || "",
              compressed: existing?.compressed ?? true,
              tree: existing?.tree || "",
              owner: data.owner || existing?.owner || "",
              frozen: existing?.frozen ?? false,
              collection: existing?.collection || null,
              burnt: existing?.burnt ?? false,
            });
          }
          return Array.from(byId.values());
        });
      };

      mergeIntoChainNfts(chainMap);

      // Second pass: any IDs that didn't resolve get one more shot after a
      // short delay (lets transient Helius/RPC errors clear and gives the DAS
      // indexer a moment to catch up).
      const missingIds = allAssetIds.filter((id) => !chainMap.has(id));
      if (missingIds.length > 0) {
        setTimeout(async () => {
          try {
            const retry = await fetchChainData(missingIds);
            if (retry.size === 0) {
              return;
            }
            // Patch the legacyNfts entries in place — only fields that came
            // back from chain replace the product fallback.
            setLegacyNfts((prev) =>
              prev.map((nft) => {
                const fix = retry.get(nft.assetId);
                if (!fix) return nft;
                return {
                  ...nft,
                  name: fix.name || nft.name,
                  image: fix.image || nft.image,
                  animationUrl: fix.animationUrl || nft.animationUrl,
                  owner: fix.owner || nft.owner,
                };
              })
            );
            mergeIntoChainNfts(retry);
          } catch (err) {
          }
        }, 3000);
      }
    } catch (err) {
    } finally {
      setLegacyLoading(false);
    }
  }, [customer.id]);

  // Load legacy on mount
  useEffect(() => {
    loadLegacy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Claim state
  const [claimInProgress, setClaimInProgress] = useState(false);
  const [activeClaimIds, setActiveClaimIds] = useState<string[]>([]);
  const [mintProgress, setMintProgress] = useState<{
    total: number;
    completed: number;
    failed: number;
    items: Array<{
      lineItemId: string;
      name: string;
      status: "waiting" | "in_progress" | "minted" | "failed";
    }>;
  } | null>(null);
  const [notice, setNotice] = useState<{
    kind: "ok" | "err";
    msg: string;
  } | null>(null);

  const orders = customer.orders?.nodes ?? [];

  // Helper: an order is eligible for new SBT mints only when it has been
  // both paid AND fulfilled by Shopify. Anything pending, refunded or
  // unfulfilled is excluded so we don't promise rewards on orders that
  // haven't actually shipped or settled.
  const isOrderEligibleForMint = useCallback((order: OrderNode) => {
    const isPaid = order.financialStatus?.toUpperCase() === "PAID";
    const isFulfilled = !!order.fulfillments?.nodes?.some(
      (f) => f.status?.toUpperCase() === "SUCCESS"
    );
    return isPaid && isFulfilled;
  }, []);

  // Set of order names that have at least one legacy SBT attached.
  // Used to detect "legacy-only" orders (no sbt.mint_data at all,
  // only entries in legacyNfts) — those are already resolved on-chain
  // via the legacy minting system and cannot be re-minted, so their
  // line items must not appear as claimable.
  const legacyOrderNames = useMemo(() => {
    const set = new Set<string>();
    for (const nft of legacyNfts) set.add(nft.orderName);
    return set;
  }, [legacyNfts]);

  // Per-order set of line item ids that already have a legacy SBT
  // matched to them (by product name). Mirrors the consumeLegacyMatch
  // loop on the Orders page: each legacy NFT is "consumed" by the
  // first line item whose name matches, so a mixed order with both
  // legacy and new-system data still correctly excludes the line items
  // that were minted via the legacy system.
  const legacyClaimedLineItems = useMemo(() => {
    const consumed = new Map<string, Set<string>>(); // orderId -> Set<lineItemId>
    const byOrderName = new Map<string, LegacyNft[]>();
    for (const nft of legacyNfts) {
      if (!byOrderName.has(nft.orderName)) byOrderName.set(nft.orderName, []);
      byOrderName.get(nft.orderName)!.push(nft);
    }
    for (const order of orders) {
      const pool = [...(byOrderName.get(order.name) || [])];
      if (pool.length === 0) continue;
      const ids = new Set<string>();
      for (const li of order.lineItems?.nodes ?? []) {
        const idx = pool.findIndex((nft) => namesMatch(nft.name, li.name));
        if (idx !== -1) {
          ids.add(li.id);
          pool.splice(idx, 1);
        }
      }
      if (ids.size > 0) consumed.set(order.id, ids);
    }
    return consumed;
  }, [orders, legacyNfts]);

  // Compute unclaimed line items — only from orders that are paid AND
  // fulfilled, that are not "legacy-only", and only the line items inside
  // those orders that don't already have a minted (or in-progress /
  // failed) SBT.
  const unclaimedItems = useMemo(() => {
    const items: Array<{
      orderId: string;
      lineItemId: string;
      name: string;
      sku: string | null;
    }> = [];
    for (const order of orders) {
      if (!isOrderEligibleForMint(order)) continue;

      // Skip legacy-only orders. An order is legacy-only when it has
      // legacy NFTs attached AND no new-system mint_data has ever been
      // written for it (i.e. nothing minted, in-progress or failed under
      // the new system). Mirrors the OrdersPage isLegacyOrder check.
      const orderSbt = sbtStatuses[order.id] || {};
      const hasNewSystemData =
        Object.keys(orderSbt).length > 0 &&
        Object.values(orderSbt).some(
          (d) => d.mint_status && d.mint_status !== "unclaimed"
        );
      if (!hasNewSystemData && legacyOrderNames.has(order.name)) continue;

      // Per-line-item legacy match: even on a mixed order, exclude the
      // specific line items whose product name lines up with a legacy
      // NFT we already loaded.
      const legacyClaimed = legacyClaimedLineItems.get(order.id) || new Set<string>();

      for (const li of order.lineItems?.nodes ?? []) {
        if (legacyClaimed.has(li.id)) continue;
        const status = getLineItemStatus(sbtStatuses, order.id, li.id, li.sku);
        if (!status || status.mint_status === "unclaimed") {
          items.push({
            orderId: order.id,
            lineItemId: li.id,
            name: li.name,
            sku: li.sku,
          });
        }
      }
    }
    return items;
  }, [
    orders,
    sbtStatuses,
    isOrderEligibleForMint,
    legacyOrderNames,
    legacyClaimedLineItems,
  ]);

  // Total collectibles owned = the NFTs we've actually loaded from chain.
  // chainNfts is the merged set of both new-system and legacy SBTs (keyed
  // by asset id, so duplicates collapse).
  const mintedCount = chainNfts.length;

  const tierInfo = computeTierInfo(mintedCount);

  // ---- SSE handling for live mint updates ----
  useEffect(() => {
    if (activeClaimIds.length === 0) return;

    const connections: EventSource[] = [];

    for (const claimId of activeClaimIds) {
      const url = `/api/solyd/claim/events?claimId=${encodeURIComponent(claimId)}`;
      const eventSource = new EventSource(url);

      eventSource.addEventListener("mint_update", (e) => {
        try {
          const data = JSON.parse(e.data);
          const { type, lineItemId, orderId, data: mintInfo } = data;

          // Update sbt statuses
          setSbtStatuses((prev) => {
            const updated = { ...prev };
            if (!updated[orderId]) updated[orderId] = {};
            updated[orderId][lineItemId] = {
              ...updated[orderId][lineItemId],
              ...mintInfo,
            };
            return updated;
          });

          // Update progress tracker
          setMintProgress((prev) => {
            if (!prev) return prev;
            const newItems = prev.items.map((item) =>
              item.lineItemId === lineItemId
                ? {
                    ...item,
                    status: (type === "mint_complete"
                      ? "minted"
                      : type === "mint_failed"
                      ? "failed"
                      : "in_progress") as "waiting" | "in_progress" | "minted" | "failed",
                  }
                : item
            );
            const completed = newItems.filter((i) => i.status === "minted").length;
            const failed = newItems.filter((i) => i.status === "failed").length;
            return { ...prev, items: newItems, completed, failed };
          });
        } catch (err) {
        }
      });

      eventSource.onerror = () => {
        eventSource.close();
      };

      connections.push(eventSource);
    }

    return () => {
      connections.forEach((es) => es.close());
    };
  }, [activeClaimIds]);

  // When all items done, finish claim
  useEffect(() => {
    if (!mintProgress) return;
    const allDone = mintProgress.items.every(
      (i) => i.status === "minted" || i.status === "failed"
    );
    if (allDone && mintProgress.total > 0) {
      setTimeout(() => {
        setClaimInProgress(false);
        setActiveClaimIds([]);
        if (mintProgress.failed === 0) {
          setNotice({ kind: "ok", msg: `${mintProgress.completed} ${t("mint.successSuffix")}` });
        } else {
          setNotice({ kind: "err", msg: t("mint.failMsg", { completed: mintProgress.completed, failed: mintProgress.failed }) });
        }
        setTimeout(() => setMintProgress(null), 5000);
        // Reload chain NFTs after a delay so Helius DAS indexer has time to index
        setTimeout(() => loadChainNfts(), 3000);
      }, 2000);
    }
  }, [mintProgress, loadChainNfts]);

  // ---- Resume mint progress after a page reload ----
  // We do not persist claim ids client-side, so SSE can't be reattached on
  // reload. Instead, on mount, if any line item in customer.orders has
  // mint_status === "in_progress", reconstruct mintProgress from the
  // server-rendered sbtStatuses and poll /claim/status for those orders so
  // the bar keeps moving until everything settles.
  useEffect(() => {
    // Only run on mount, and only when we don't already have a live SSE claim.
    if (activeClaimIds.length > 0) return;

    const ordersWithActive = new Set<string>();
    for (const order of orders) {
      const orderSbt = sbtStatusesRef.current[order.id] || {};
      for (const data of Object.values(orderSbt)) {
        if (data.mint_status === "in_progress") {
          ordersWithActive.add(order.id);
          break;
        }
      }
    }
    if (ordersWithActive.size === 0) return;

    // Only line items that are *currently* in_progress are considered part
    // of the resumed batch. Previously-minted SBTs in the same order belong
    // to a prior claim and must not inflate the bar's denominator.
    type ItemStatus = "waiting" | "in_progress" | "minted" | "failed";
    const items: Array<{ lineItemId: string; name: string; status: ItemStatus }> = [];
    for (const order of orders) {
      if (!ordersWithActive.has(order.id)) continue;
      const orderSbt = sbtStatusesRef.current[order.id] || {};
      for (const li of order.lineItems?.nodes ?? []) {
        const md = findMintData(orderSbt, li.id, li.sku);
        if (md?.mint_status === "in_progress") {
          items.push({
            lineItemId: li.id,
            name: li.name,
            status: "in_progress",
          });
        }
      }
    }
    if (items.length === 0) return;

    setClaimInProgress(true);
    setMintProgress({
      total: items.length,
      completed: 0,
      failed: 0,
      items,
    });

    const orderIdList = Array.from(ordersWithActive);
    let cancelled = false;
    let interval: number | null = null;

    const poll = async () => {
      for (const orderId of orderIdList) {
        try {
          const res = await solydCall("/claim/status", { orderId });
          if (cancelled || !res?.success) continue;
          const meta = res.metadata as Record<string, MintData> | undefined;
          if (!meta) continue;

          setSbtStatuses((prev) => ({
            ...prev,
            [orderId]: { ...(prev[orderId] || {}), ...meta },
          }));

          setMintProgress((prev) => {
            if (!prev) return prev;
            let changed = false;
            const newItems = prev.items.map((item) => {
              const md = findMintData(meta, item.lineItemId, null);
              const s = md?.mint_status;
              if (!s) return item;
              const ns: ItemStatus =
                s === "minted" ? "minted" : s === "failed" ? "failed" : "in_progress";
              if (ns !== item.status) changed = true;
              return { ...item, status: ns };
            });
            if (!changed) return prev;
            return {
              ...prev,
              items: newItems,
              completed: newItems.filter((i) => i.status === "minted").length,
              failed: newItems.filter((i) => i.status === "failed").length,
            };
          });
        } catch (e) {
        }
      }
    };

    const initialTimer = window.setTimeout(poll, 1500);
    interval = window.setInterval(() => {
      const allSettled = orderIdList.every((orderId) => {
        const sb = sbtStatusesRef.current[orderId] || {};
        return !Object.values(sb).some((d) => d.mint_status === "in_progress");
      });
      if (allSettled) {
        if (interval !== null) {
          window.clearInterval(interval);
          interval = null;
        }
        return;
      }
      poll();
    }, 4000) as unknown as number;

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      if (interval !== null) window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- CLAIM ALL unclaimed items ----
  async function claimAll() {
    try {
      setNotice(null);

      if (!wallet.trim()) {
        setNotice({ kind: "err", msg: t("mint.noWallet") });
        return;
      }

      // Block the claim until both NFT sources have settled. Without this
      // a user could click Claim All while we're still loading legacy /
      // chain data and we'd send stale line items to /claim/start.
      if (chainNftsLoading || legacyLoading) {
        setNotice({
          kind: "err",
          msg: t("mint.stillChecking"),
        });
        return;
      }

      // Final defensive filter right before the call: re-check each
      // candidate against the freshly-loaded NFT sources and drop any
      // line item that already has a legacy SBT, an existing chain SBT
      // matched by name, or any sbt.mint_data entry that's past the
      // unclaimed state. This keeps the count we send to the backend in
      // sync with what the user can actually mint, even if the memo is
      // briefly stale.
      const chainSbtNames = new Set(
        chainNfts.map((n) => normalizeName(n.name || ""))
      );
      const safeItems = unclaimedItems.filter((item) => {
        const orderSbt = sbtStatuses[item.orderId] || {};
        const status = findMintData(orderSbt, item.lineItemId, item.sku);
        if (status && status.mint_status && status.mint_status !== "unclaimed") {
          return false;
        }
        const legacyClaimed = legacyClaimedLineItems.get(item.orderId);
        if (legacyClaimed?.has(item.lineItemId)) return false;
        const norm = normalizeName(item.name);
        if (norm && chainSbtNames.has(norm)) return false;
        return true;
      });

      const dropped = unclaimedItems.length - safeItems.length;
      if (dropped > 0) {
      }

      if (safeItems.length === 0) {
        setNotice({ kind: "ok", msg: t("mint.allClaimed") });
        return;
      }

      setClaimInProgress(true);

      // Group by order
      const byOrder: Record<string, string[]> = {};
      for (const item of safeItems) {
        if (!byOrder[item.orderId]) byOrder[item.orderId] = [];
        byOrder[item.orderId].push(item.lineItemId);
      }

      const progressItems = safeItems.map((item) => ({
        lineItemId: item.lineItemId,
        name: item.name,
        status: "waiting" as const,
      }));

      setMintProgress({
        total: safeItems.length,
        completed: 0,
        failed: 0,
        items: progressItems,
      });

      let successCount = 0;
      const claimIds: string[] = [];
      const orderEntries = Object.entries(byOrder);

      for (let i = 0; i < orderEntries.length; i++) {
        const [orderId, lineItemIds] = orderEntries[i];
        try {
          if (i > 0) await delay(REQUEST_DELAY);
          const result = await solydCall("/claim/start", {
            customerId: customer.id,
            orderId,
            lineItemIds,
            walletAddress: wallet.trim(),
          });
          if (result && result.success) {
            successCount += lineItemIds.length;
            if (result.claimId) claimIds.push(result.claimId as string);
          }
        } catch (e) {
        }
      }

      if (successCount > 0) {
        // Update local state to in_progress
        setSbtStatuses((prev) => {
          const updated = { ...prev };
          for (const [orderId, lineItemIds] of orderEntries) {
            if (!updated[orderId]) updated[orderId] = {};
            for (const liId of lineItemIds) {
              updated[orderId][liId] = {
                ...updated[orderId][liId],
                mint_status: "in_progress",
                wallet_address: wallet.trim(),
              };
            }
          }
          return updated;
        });

        if (claimIds.length > 0) {
          setActiveClaimIds(claimIds);
        }
      } else {
        setNotice({ kind: "err", msg: t("mint.startFailed") });
        setClaimInProgress(false);
        setMintProgress(null);
      }
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : t("mint.claimFailed");
      setNotice({ kind: "err", msg: errorMsg });
      setClaimInProgress(false);
      setMintProgress(null);
    }
  }

  // ---- Navigation ----
  const handleNavigate = (target: string) => {
    setMobileMenuOpen(false);
    if (target === "webshop") {
      window.open("https://solyd.store", "_blank");
      return;
    }
    if (target === "support") {
      window.open("https://solyd.store/pages/contact", "_blank");
      return;
    }
    if (target === "tutorial") {
      // Always replay the tour from the dashboard, regardless of completion state.
      setSidebarItem("dashboard");
      setShowTour(false);
      // Defer so the dashboard mounts and tour targets are in the DOM.
      setTimeout(() => setShowTour(true), 60);
      return;
    }
    setSidebarItem(target);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/shopify/logout", { method: "POST" });
    window.location.href = "/";
  };

  const sidebarUser = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    displayName: customer.displayName,
    imageUrl: customer.imageUrl,
    emailAddress: customer.emailAddress,
    walletAddress: customer.wallet?.value || null,
  };

  return (
    <div style={{ minHeight: "100dvh", background: "#fff" }}>
      <style>{layoutStyles}</style>
      <style>{premiumStyles}</style>

      <Header
        onNavigate={(target) => {
          if (target === "landing") window.location.href = "/";
          else if (target === "shop") window.open("https://solyd.store", "_blank");
        }}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
      />

      <div className="vip-layout">
        <Sidebar
          activeItem={sidebarItem}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          user={sidebarUser}
          tier={tierInfo.tier}
          mobileOpen={mobileMenuOpen}
          onMobileClose={() => setMobileMenuOpen(false)}
          dataTour="sidebar-nav"
        />

        <main className="vip-main">
          {/* Notice bar */}
          {notice && (
            <div
              className={`vip-notice ${notice.kind === "ok" ? "vip-notice-ok" : "vip-notice-err"}`}
              onClick={() => setNotice(null)}
            >
              {notice.msg}
            </div>
          )}

          {/* Mint progress bar */}
          {mintProgress && (
            <MintProgressBar progress={mintProgress} />
          )}

          {/* Mobile welcome card — shown on first visit on small screens */}
          {showWelcomeCard && (
            <div className="vip-welcome-card" onClick={() => { markTourCompleted(); setShowWelcomeCard(false); }}>
              <style>{welcomeCardStyles}</style>
              <div className="vip-welcome-icon">✦</div>
              <div className="vip-welcome-text">
                <h3>{t("tour.s1.title")}</h3>
                <p>{t("tour.s2.desc")}</p>
              </div>
              <span className="vip-welcome-close">×</span>
            </div>
          )}

          {/* === REWARDS PAGE === */}
          {sidebarItem === "rewards" && (
            <RewardsPage
              unclaimedCount={unclaimedItems.length}
              mintedCount={mintedCount}
              claimInProgress={claimInProgress}
              onClaimAll={claimAll}
              nftsLoading={chainNftsLoading || legacyLoading}
            />
          )}

          {/* === DASHBOARD PAGE === */}
          {sidebarItem === "dashboard" && (
            <DashboardPage
              customer={customer}
              mintedCount={mintedCount}
              tierInfo={tierInfo}
              onNavigate={setSidebarItem}
            />
          )}

          {/* === ORDERS PAGE === */}
          {sidebarItem === "orders" && (
            <OrdersPage orders={orders} sbtStatuses={sbtStatuses} chainNfts={chainNfts} legacyNfts={legacyNfts} legacyLoading={legacyLoading} />
          )}

          {/* === ACCOUNT PAGE === */}
          {sidebarItem === "account" && (
            <AccountPage customer={customer} mintedCount={mintedCount} tierInfo={tierInfo} />
          )}
        </main>
      </div>

      <Footer />

      {/* Tour overlay */}
      {showTour && (
        <VipTour
          steps={tourSteps}
          onEnd={() => setShowTour(false)}
          onNavigate={(page) => setSidebarItem(page)}
        />
      )}
    </div>
  );
}

// ============================================
// MINT PROGRESS BAR
// ============================================

function MintProgressBar({
  progress,
}: {
  progress: {
    total: number;
    completed: number;
    failed: number;
    items: Array<{ lineItemId: string; name: string; status: string }>;
  };
}) {
  const { t } = useLang();
  const total = progress.total;
  const settled = progress.completed + progress.failed;
  const realPct = total > 0 ? (settled / total) * 100 : 0;
  const chunk = total > 0 ? 100 / total : 0;
  const hasActive = progress.items.some(
    (i) => i.status === "in_progress" || i.status === "waiting"
  );

  // Creep model: only the *next* chunk creeps at any given time, regardless
  // of how many items the worker has flipped to in_progress in parallel.
  // This matches what users actually feel watching mints land — even if 4
  // items are technically queued on chain, the bar shouldn't sprint past
  // 80% while only one has been minted. The phase timer resets on each
  // real settlement, so the bar creeps toward the next chunk boundary,
  // then jumps up when an SBT actually lands.
  const phaseStartRef = useRef<number>(Date.now());
  const lastSettledRef = useRef<number>(settled);
  useEffect(() => {
    if (settled !== lastSettledRef.current) {
      phaseStartRef.current = Date.now();
      lastSettledRef.current = settled;
    }
  }, [settled]);

  const [displayPct, setDisplayPct] = useState(realPct);

  // k(t) = t² / (t² + T²) with T=25 → ~27% of chunk at 15s, ~59% at 30s,
  // ~85% at 60s. Capped at 92% of one chunk so the real settlement always
  // produces a visible jump up to the chunk boundary.
  useEffect(() => {
    if (!hasActive) {
      setDisplayPct((prev) => Math.max(prev, realPct));
      return;
    }
    let timer = 0;
    const T = 25;
    const tick = () => {
      const elapsed = (Date.now() - phaseStartRef.current) / 1000;
      const e2 = elapsed * elapsed;
      const k = Math.min(0.92, e2 / (e2 + T * T));
      const target = realPct + chunk * k;
      setDisplayPct((prev) => Math.max(prev, Math.min(target, 99.5)));
      timer = window.setTimeout(tick, 300) as unknown as number;
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [hasActive, realPct, chunk, settled]);

  // Snap forward when settled count grows.
  useEffect(() => {
    setDisplayPct((prev) => Math.max(prev, realPct));
  }, [realPct]);

  const shownPct = settled === total && total > 0 ? 100 : Math.min(displayPct, 99.5);
  const pctLabel = settled === total && total > 0 ? 100 : Math.floor(shownPct);

  // Rotating dynamic tips while we wait.
  const tips = useMemo(
    () => [
      t("mint.tip.0"), t("mint.tip.1"), t("mint.tip.2"), t("mint.tip.3"),
      t("mint.tip.4"), t("mint.tip.5"), t("mint.tip.6"), t("mint.tip.7"),
    ],
    [t]
  );
  const [tipIdx, setTipIdx] = useState(0);
  useEffect(() => {
    if (!hasActive) return;
    const id = window.setInterval(() => {
      setTipIdx((i) => (i + 1) % tips.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [hasActive, tips.length]);

  const currentItem =
    progress.items.find((i) => i.status === "in_progress") ??
    progress.items.find((i) => i.status === "waiting");

  return (
    <>
      <style>{mintBarStyles}</style>
      <div className="mp-bar">
        <div className="mp-top">
          <div className="mp-left">
            <div className="mp-status-row">
              <span className="mp-dot" />
              <span className="mp-status-label">{t("mint.activeClaimInProgress")}</span>
            </div>
            <div className="mp-nft-name">
              {currentItem ? displayProductName(currentItem.name) : t("orders.processing2")}
            </div>
            {hasActive && (
              <div className="mp-tip" key={tipIdx}>
                {tips[tipIdx]}
              </div>
            )}
          </div>
          <div className="mp-right">
            <span className="mp-right-label">{t("mint.claimedLabel")}</span>
            <span className="mp-right-value">
              {progress.completed}/{progress.total}
            </span>
          </div>
        </div>
        <div className="mp-track">
          <div
            className={`mp-fill${hasActive ? " mp-fill-active" : ""}`}
            style={{ width: shownPct + "%" }}
          />
        </div>
        {hasActive && (
          <div className="mp-patience">{t("mint.patience")}</div>
        )}
        <div className="mp-bottom">
          <div className="mp-txid">
            {t("mint.completed", { count: progress.items.filter((i) => i.status === "minted").length })}
            {progress.failed > 0 && ` · ${t("mint.failed", { count: progress.failed })}`}
          </div>
          <div className="mp-pct">{pctLabel}% {t("mint.completePct")}</div>
        </div>
      </div>
    </>
  );
}

// ============================================
// REWARDS PAGE
// ============================================

function RewardsPage({
  unclaimedCount,
  mintedCount,
  claimInProgress,
  onClaimAll,
  nftsLoading,
}: {
  unclaimedCount: number;
  mintedCount: number;
  claimInProgress: boolean;
  onClaimAll: () => void;
  nftsLoading: boolean;
}) {
  const { t } = useLang();
  return (
    <>
      <style>{rewardsStyles}</style>
      <div className="vr-hero" data-tour="rewards-hero">
        <h1 className="vr-title">{t("rewards.title")}</h1>
        <p className="vr-desc">{t("rewards.desc")}</p>
      </div>

      {nftsLoading ? (
        <div className="cr-box cr-box-loading" data-tour="rewards-claim">
          <div className="cr-left">
            <h2 className="cr-title">{t("rewards.claimTitle")}</h2>
            <p className="cr-desc">{t("common.loading")}</p>
          </div>
          <div className="cr-loading-spinner" aria-hidden="true" />
        </div>
      ) : (
        <div className="cr-box" data-tour="rewards-claim">
          <div className="cr-left">
            <h2 className="cr-title">{t("rewards.claimTitle")}</h2>
            <p className="cr-desc">
              {unclaimedCount > 0
                ? t("rewards.claimDesc.unclaimed", { count: unclaimedCount })
                : mintedCount > 0
                ? t("rewards.claimDesc.allClaimed")
                : t("rewards.claimDesc.none")}
            </p>
          </div>
          <button
            className="cr-btn"
            onClick={onClaimAll}
            disabled={claimInProgress || unclaimedCount === 0}
          >
            {claimInProgress
              ? t("rewards.minting")
              : unclaimedCount > 0
              ? t("rewards.claimAll")
              : t("rewards.allClaimed")}
          </button>
        </div>
      )}

      {/* TMP: rewards data not yet available — show a single Coming Soon placeholder. */}
      <div className="rw-coming-soon" data-tour="rewards-grid" aria-label={t("dashboard.comingSoon")}>
        <span className="rw-coming-soon-text">{t("dashboard.comingSoon")}</span>
      </div>

      {/* ── Events section ─────────────────────────── */}
      <div className="vr-hero" data-tour="events-hero">
        <h1 className="vr-title">{t("events.title")}</h1>
        <p className="vr-desc">{t("events.desc")}</p>
      </div>

      <div className="rw-grid" data-tour="events-grid">
        {events.map((ev) => (
          <div key={ev.id} className={`rw-card${ev.upcoming ? " rw-card-upcoming" : ""}`}>
            <div
              className="rw-img"
              style={{ background: ev.image ? `url(${ev.image}) center / cover no-repeat` : ev.background }}
            >
              {ev.dateLabel && <span className="rw-badge">{ev.dateLabel}</span>}
              {ev.upcoming && (
                <div className="rw-upcoming-overlay">
                  <span className="rw-upcoming-text">{t("events.nextSoon")}</span>
                </div>
              )}
            </div>
            <div className="rw-body">
              <h3 className="rw-name">{ev.name}</h3>
              {ev.location && <p className="rw-location">{ev.location}</p>}
              <p className="rw-desc">{ev.description}</p>
              <div className="rw-divider" />
              <div className="rw-footer">
                <div className="rw-eligibility">
                  <span className="rw-elig-label">{t("events.eventLabel")}</span>
                  <span className="rw-elig-value">{ev.upcoming ? t("events.upcoming") : t("events.recap")}</span>
                </div>
                {ev.upcoming ? (
                  <button className="rw-order-btn" disabled style={{ opacity: 0.5, cursor: "not-allowed" }}>
                    {t("events.upcoming")}
                  </button>
                ) : (
                  <a
                    href={ev.xLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rw-order-btn"
                  >
                    {t("events.recap")}
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// ============================================
// DASHBOARD PAGE
// ============================================

function DashboardPage({
  customer,
  mintedCount,
  tierInfo,
  onNavigate,
}: {
  customer: Customer;
  mintedCount: number;
  tierInfo: TierInfo;
  onNavigate: (page: string) => void;
}) {
  const { t } = useLang();

  const tierColor = tierInfo.tier === "plasma" ? "#4A6ED4" : tierInfo.tier === "purple" ? "#8B4CD6" : tierInfo.tier === "silver" ? "#888" : "#999";

  return (
    <>
      <style>{dashboardStyles}</style>
      <style>{collectiblesGridStyles}</style>
      <style>{showcaseStyles}</style>

      <div className="db-grid" data-tour="dashboard-hero">
        <div className="db-hero">
          <h1 className="db-title">{t("dashboard.title")}</h1>
          <p className="db-desc">
            {t("dashboard.welcome", { name: customer.firstName || "VIP" })}
          </p>
        </div>
        <div className="db-stat-card" data-tour="dashboard-stats">
          {tierInfo.tier !== "none" && (
            <>
              <div className="db-rank-row">
                <img
                  src={`/img/tier-${tierInfo.tier}.png`}
                  alt={`${tierInfo.displayName} tier badge`}
                  className="db-rank-img"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                />
                <div className="db-rank-text">
                  <button
                    type="button"
                    className="db-rank-name-btn"
                    onClick={() => onNavigate("account")}
                    aria-label="View tier details"
                  >
                    <span className="db-rank-name" style={{ color: tierColor }}>{tierInfo.displayName}</span>
                    <span className="db-rank-view">{t("common.view")}</span>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path d="M3.5 9L8 6L3.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <span className="db-rank-label">{t("dashboard.title")}</span>
                </div>
              </div>
              <div className="db-stat-divider" />
            </>
          )}
          <span className="db-stat-label">{t("dashboard.totalCollectibles")}</span>
          <span className="db-stat-number">{mintedCount}</span>
        </div>
      </div>

      {/* Welcome video — shown above the Monolith series block */}
      {(() => {
        const embed = getYouTubeEmbedUrl(WELCOME_VIDEO_URL);
        if (!embed) return null;
        return (
          <div className="db-welcome-video">
            <span className="db-welcome-video-label">{t("dashboard.welcomeLabel")}</span>
            <div className="db-welcome-video-frame">
              <iframe
                src={embed}
                title="Welcome video"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        );
      })()}

      <div className="db-separator" data-tour="dashboard-news">
        <span className="db-sep-title">{t("dashboard.news")}</span>
      </div>

      {/* TMP: Daily Digest data not yet available — render a blurred skeleton of the
          drops grid behind a Coming Soon overlay so users see outlines but nothing readable. */}
      <div className="dd-soon-wrap" aria-label={t("dashboard.comingSoon")}>
        <div className="dd-soon-blur" aria-hidden="true">
          <div className="cg-grid">
            <div className="cg-featured">
              <div className="cg-featured-img" style={{ background: "linear-gradient(135deg,#2d1b4e 0%,#1a3a2a 50%,#3b2d5e 100%)" }}>
                <div className="cg-featured-overlay">
                  <div className="cg-featured-bottom">
                    <div className="cg-featured-left">
                      <span className="cg-edition-badge">█████</span>
                      <h3 className="cg-featured-title">█████████████</h3>
                      <p className="cg-featured-date">██████████</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="cg-next">
              <p className="cg-next-label">██████████</p>
              <h3 className="cg-next-title">█████████████</h3>
              <p className="cg-next-desc">█████████████████████████████████████</p>
              <div className="cg-next-bar"><div className="cg-next-bar-fill" style={{ width: "60%" }} /></div>
              <div className="cg-next-bar-info">
                <span className="cg-next-bar-label">█████████████</span>
                <span className="cg-next-bar-pct">██%</span>
              </div>
            </div>
          </div>
        </div>
        <div className="dd-soon-overlay">
          <span className="dd-soon-text">{t("dashboard.comingSoon")}</span>
        </div>
      </div>

      <div className="db-separator">
        <span className="db-sep-title">{t("dashboard.news2")}</span>
      </div>

      {/* Showcase row */}
      <div className="sc-grid">
        {showcaseCards.map((card, i) => {
          const inner = (
            <>
              <div className="sc-img" style={{ background: card.background }}>
                <div className="sc-icon-wrap">
                  {card.icon === "discord" && (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
                      <path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1569 2.4189Z"/>
                    </svg>
                  )}
                  {card.icon === "x" && (
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231L18.244 2.25Zm-1.16 17.52h1.833L7.084 4.126H5.117L17.084 19.77Z"/>
                    </svg>
                  )}
                </div>
              </div>
              <div className="sc-label">{card.label}</div>
            </>
          );

          if (card.type === "soon") {
            return (
              <div key={i} className="sc-card sc-card-soon" aria-disabled="true">
                {inner}
                <div className="sc-soon-overlay">
                  <span className="sc-soon-text">{t("dashboard.availableSoon")}</span>
                </div>
              </div>
            );
          }

          return (
            <a
              key={i}
              href={card.href}
              target="_blank"
              rel="noopener noreferrer"
              className="sc-card sc-card-link"
            >
              {inner}
            </a>
          );
        })}
      </div>
    </>
  );
}

// ============================================
// ORDERS PAGE
// ============================================

function NftMedia({ image, animationUrl }: { image: string | null; animationUrl: string | null }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const src = animationUrl || image;

  const isVideo = !!animationUrl && !animationUrl.endsWith(".gif") &&
    (animationUrl.endsWith(".mp4") || animationUrl.endsWith(".webm") || animationUrl.includes("/video/"));

  // When chain media is missing or fails to load we fall back to the
  // local sbt.mp4 placeholder, looping silently like a GIF. The fallback
  // is always rendered underneath so it shows during the loading state
  // too — the real media simply layers on top once it's ready.
  const showOverlay = !!src && status === "loaded";

  return (
    <div className="oh-collectible-img">
      <video
        src="/img/sbt.mp4"
        autoPlay
        loop
        muted
        playsInline
        className="oh-nft-media oh-nft-fallback"
        aria-hidden="true"
      />
      {src && (
        isVideo ? (
          <video
            src={src}
            autoPlay
            loop
            muted
            playsInline
            className="oh-nft-media oh-nft-overlay"
            style={{ opacity: showOverlay ? 1 : 0 }}
            onLoadedData={() => setStatus("loaded")}
            onError={() => setStatus("error")}
          />
        ) : (
          <img
            src={src}
            alt=""
            className="oh-nft-media oh-nft-overlay"
            style={{ opacity: showOverlay ? 1 : 0 }}
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("error")}
          />
        )
      )}
    </div>
  );
}

function OrdersPage({
  orders,
  sbtStatuses,
  chainNfts,
  legacyNfts,
  legacyLoading,
}: {
  orders: OrderNode[];
  sbtStatuses: SbtStatuses;
  chainNfts: ChainNft[];
  legacyNfts: LegacyNft[];
  legacyLoading: boolean;
}) {
  const { t } = useLang();

  // Only show orders that are both Paid and Fulfilled. Anything else
  // (pending, refunded, cancelled, partially fulfilled with no successful
  // fulfillment yet) is hidden from the customer-facing list.
  const visibleOrders = useMemo(
    () =>
      orders.filter((o) => {
        const isPaid = o.financialStatus?.toUpperCase() === "PAID";
        const isFulfilled = !!o.fulfillments?.nodes?.some(
          (f) => f.status?.toUpperCase() === "SUCCESS"
        );
        return isPaid && isFulfilled;
      }),
    [orders]
  );

  // Index chain NFTs by asset ID
  const nftMap = useMemo(() => {
    const map = new Map<string, ChainNft>();
    for (const nft of chainNfts) map.set(nft.assetId, nft);
    return map;
  }, [chainNfts]);

  // Index legacy NFTs by order name
  const legacyByOrder = useMemo(() => {
    const map = new Map<string, LegacyNft[]>();
    for (const nft of legacyNfts) {
      const key = nft.orderName;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(nft);
    }
    return map;
  }, [legacyNfts]);

  return (
    <>
      <style>{ordersStyles}</style>
      <div className="oh-hero" data-tour="orders-hero">
        <h1 className="oh-title">{t("orders.title")}</h1>
        <p className="oh-desc">
          {t("orders.desc")}{" "}
          <a
            href="https://solyd.store/customer_authentication/redirect?locale=en&region_country=HU&_cs=3pam.S_HUPE_t_f_e5K7pv0uSqSBNNtE8l*rcQ_%257B%257D"
            target="_blank"
            rel="noopener noreferrer"
            className="oh-inline-link"
          >
            {t("orders.manageLink")} &#x2197;
          </a>
        </p>
      </div>

      <div className="oh-list" data-tour="orders-list">
        {visibleOrders.map((order) => {
          const lineItems = order.lineItems?.nodes ?? [];
          const orderLegacy = legacyByOrder.get(order.name) || [];

          // Check if this order has ANY sbt.mint_data entries (new system).
          // If it does, it is NOT a legacy order and legacy matching is skipped.
          const orderSbt = sbtStatuses[order.id] || {};
          const hasAnySbtData = Object.keys(orderSbt).length > 0 &&
            Object.values(orderSbt).some((d) => d.mint_status && d.mint_status !== "unclaimed");
          const isLegacyOrder = !hasAnySbtData && orderLegacy.length > 0;

          // For legacy orders, build a pool of available NFTs and match by product name.
          // Each NFT is consumed once (handles multiple items with the same product).
          const legacyPool = isLegacyOrder ? [...orderLegacy] : [];

          function consumeLegacyMatch(productName: string): LegacyNft | null {
            const idx = legacyPool.findIndex((nft) => namesMatch(nft.name, productName));
            if (idx === -1) return null;
            return legacyPool.splice(idx, 1)[0];
          }

          return (
            <div key={order.id} className="oh-card">
              {/* Order header */}
              <div className="oh-order-header">
                <span className="oh-order-num">{t("orders.orderLabel")} {order.name}</span>
                <span className="oh-date">{formatDate(order.processedAt)}</span>
              </div>

              {/* Individual line items */}
              <div className="oh-items">
                {lineItems.map((li) => {
                  // Check new-system SBT status first. The Customer Account API
                  // can hand back a different `id` shape than the admin GID
                  // mint_data is keyed under, so findMintData also matches by
                  // numeric id + SKU.
                  const mintData = findMintData(orderSbt, li.id, li.sku);
                  const newStatus = mintData?.mint_status || null;
                  const newAssetId = mintData?.asset_id || null;

                  // Legacy match: only for orders with no sbt.mint_data, match NFT name to product name
                  const legacyMatch = isLegacyOrder ? consumeLegacyMatch(li.name) : null;

                  const isMinted = newStatus === "minted" || !!legacyMatch;
                  const isInProgress = newStatus === "in_progress";
                  const isFailed = newStatus === "failed";
                  const isUnclaimed = !isMinted && !isInProgress && !isFailed;

                  // Resolve NFT display data
                  const assetId = newAssetId || legacyMatch?.assetId || null;
                  const chainNft = assetId ? nftMap.get(assetId) || null : null;
                  const nftImage = chainNft?.image || legacyMatch?.image || null;
                  const nftAnimUrl = chainNft?.animationUrl || legacyMatch?.animationUrl || null;
                  const nftName = chainNft?.name || legacyMatch?.name || null;
                  const isLegacy = !!legacyMatch && !newAssetId;
                  const showLegacyLoading = legacyLoading && !hasAnySbtData && isUnclaimed;

                  return (
                    <div key={li.id} className="oh-item">
                      <div className="oh-item-left">
                        <div
                          className="oh-product-img"
                          style={{
                            background: li.image?.url
                              ? `url(${li.image.url}) center / cover no-repeat`
                              : "linear-gradient(135deg, #c0c0c0 0%, #e0e0e0 50%, #b0b0b0 100%)",
                          }}
                        />
                        <div className="oh-info">
                          <h3 className="oh-product-name">{displayProductName(li.name)}</h3>
                          {li.variantTitle && (
                            <p className="oh-variant">{li.variantTitle}</p>
                          )}
                        </div>
                      </div>

                      <div className="oh-item-right">
                        {showLegacyLoading ? (
                          <div className="oh-right oh-right-pending">
                            <div className="oh-pending-icon">
                              <div className="oh-minting-spinner" />
                            </div>
                            <div className="oh-collectible-info">
                              <span className="oh-collectible-label">{t("orders.checkingNfts")}</span>
                              <span className="oh-collectible-name oh-pending-name">{t("common.loading")}</span>
                            </div>
                          </div>
                        ) : isMinted ? (
                          <div className="oh-right">
                            <NftMedia image={nftImage} animationUrl={nftAnimUrl} />
                            <div className="oh-collectible-info">
                              <span className="oh-collectible-label">
                                {t("orders.collectibleEarned")}
                                {isLegacy && <span className="oh-legacy-tag">{t("orders.legacy")}</span>}
                              </span>
                              <span className="oh-collectible-name">
                                {nftName || t("orders.sbtCollectible")}
                              </span>
                            </div>
                            {assetId && (
                              <a
                                href={`${EXPLORER_BASE}/${assetId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="oh-arrow"
                              >
                                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                  <path d="M4 10L10 4M10 4H5M10 4V9" stroke="#999" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </a>
                            )}
                          </div>
                        ) : isInProgress ? (
                          <div className="oh-right oh-right-pending">
                            <div className="oh-pending-icon">
                              <div className="oh-minting-spinner" />
                            </div>
                            <div className="oh-collectible-info">
                              <span className="oh-collectible-label">{t("orders.mintingInProgress")}</span>
                              <span className="oh-collectible-name oh-pending-name">{t("orders.processing2")}</span>
                            </div>
                          </div>
                        ) : isFailed ? (
                          <div className="oh-right oh-right-failed">
                            <div className="oh-collectible-info">
                              <span className="oh-collectible-label" style={{ color: "#DC2626" }}>{t("orders.failedStatus")}</span>
                              <span className="oh-collectible-name oh-pending-name">{t("orders.retryAvailable")}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="oh-right oh-right-pending">
                            <div className="oh-pending-icon">
                              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                <circle cx="12" cy="12" r="10" stroke="#ccc" strokeWidth="1.5" strokeDasharray="4 3" />
                              </svg>
                            </div>
                            <div className="oh-collectible-info">
                              <span className="oh-collectible-label">{t("orders.toBeClaimed")}</span>
                              <span className="oh-collectible-name oh-pending-name">{t("orders.pending")}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {visibleOrders.length === 0 && (
          <p style={{ color: "#999", textAlign: "center", padding: 40 }}>{t("orders.noOrders")}</p>
        )}
      </div>
    </>
  );
}

// ============================================
// ACCOUNT PAGE
// ============================================

function AccountPage({ customer, mintedCount, tierInfo }: { customer: Customer; mintedCount: number; tierInfo: TierInfo }) {
  const { t } = useLang();

  const tierCards = [
    {
      tier: "silver" as TierName,
      level: t("account.tier1.subtitle"),
      name: t("account.tier1.name"),
      reqLabel: t("account.tier1.req"),
      casesReq: 1,
    },
    {
      tier: "purple" as TierName,
      level: t("account.tier2.subtitle"),
      name: t("account.tier2.name"),
      reqLabel: t("account.tier2.req"),
      casesReq: 5,
    },
    {
      tier: "plasma" as TierName,
      level: t("account.tier3.subtitle"),
      name: t("account.tier3.name"),
      reqLabel: t("account.tier3.req"),
      casesReq: 15,
    },
  ];

  const tierAccent: Record<TierName, string> = {
    none: "#999",
    silver: "#888",
    purple: "#8B4CD6",
    plasma: "#4A6ED4",
  };

  return (
    <>
      <style>{accountStyles}</style>
      <style>{tierStyles}</style>
      <div className="ac-hero">
        <h1 className="ac-title">{t("account.title")}</h1>
        <p className="ac-desc">
          {t("account.desc")}{" "}
          <a
            href="https://solyd.store/customer_authentication/redirect?locale=en&region_country=HU&_cs=3pam.S_HUPE_t_f_e5K7pv0uSqSBNNtE8l*rcQ_%257B%257D"
            target="_blank"
            rel="noopener noreferrer"
            className="ac-inline-link"
          >
            {t("account.manageLink")} &#x2197;
          </a>
        </p>
      </div>

      {/* ── Tier Status Box ─────────────────────────── */}
      <div className="tr-status-box" data-tour="account-tier-status">
        <div className="tr-status-top">
          <div className="tr-status-left">
            <div className="tr-active-row">
              <span className="tr-active-dot" />
              <span className="tr-active-label">{t("account.activeStatus")}</span>
            </div>
            <h2 className="tr-status-heading">
              {t("account.currentTier")}{" "}
              <span className="tr-status-tier-name" style={{ color: tierAccent[tierInfo.tier] }}>
                {tierInfo.tier === "none" ? "—" : tierInfo.displayName}
              </span>
            </h2>
            {tierInfo.tier === "none" ? (
              <p className="tr-status-sub">{tierInfo.casesToNext ?? 1} {t("account.tierMore")} {tierInfo.nextTierName ?? t("account.tier1.name")}</p>
            ) : tierInfo.nextTierName ? (
              <p className="tr-status-sub">
                {tierInfo.casesToNext} {t("account.tierMore")} {tierInfo.nextTierName}
              </p>
            ) : (
              <p className="tr-status-sub tr-status-max">&#x2726; {tierInfo.displayName}</p>
            )}
          </div>
          {tierInfo.tier !== "none" && (
            <div className="tr-status-badge">
              <img
                src={`/img/tier-${tierInfo.tier}.png`}
                alt={`${tierInfo.displayName} tier badge`}
                className="tr-status-img"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
              />
            </div>
          )}
        </div>
        <div className="tr-progress-wrap">
          <div className="tr-progress-header">
            <div className="tr-progress-meta">
              <div className="tr-progress-stat">
                <span className="tr-progress-stat-num">{tierInfo.casesHeld}</span>
                <span className="tr-progress-stat-label">{t("account.tierCases")}</span>
              </div>
              {tierInfo.casesForNext !== null && (
                <div className="tr-progress-stat">
                  <span className="tr-progress-stat-num">{tierInfo.casesForNext}</span>
                  <span className="tr-progress-stat-label">{t("account.tierTarget")}</span>
                </div>
              )}
            </div>
            <span className="tr-progress-pct">{tierInfo.progress}% {t("account.tierProgress")}</span>
          </div>
          <div className="tr-progress-bar">
            <div className="tr-progress-fill" style={{ width: `${tierInfo.progress}%` }} />
          </div>
        </div>
      </div>

      {/* ── Tier Cards ───────────────────────────────── */}
      <div className="tr-cards-grid" data-tour="account-tier-cards">
        {tierCards.map((card) => {
          const isCurrent = tierInfo.tier === card.tier;
          const casesMet = mintedCount >= card.casesReq;
          const accent = tierAccent[card.tier];
          return (
            <div key={card.tier} className={`tr-card${isCurrent ? " tr-card-current" : ""}`}>
              {isCurrent && (
                <div className="tr-card-current-label">{t("account.current")}</div>
              )}
              <div className="tr-card-body">
                <span className="tr-card-level">{card.level}</span>
                <h3 className="tr-card-name" style={{ color: accent }}>{card.name}</h3>
                <div className="tr-card-badge-wrap">
                  <img
                    src={`/img/tier-${card.tier}.png`}
                    alt={`${card.name} tier badge`}
                    className="tr-card-img"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  />
                </div>

                <div className="tr-card-divider" />
                <div className="tr-card-reqs">
                  <div className={`tr-card-req${casesMet ? " tr-req-met" : ""}`}>
                    {casesMet ? (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <circle cx="8" cy="8" r="7.5" stroke="#006D35" strokeWidth="1"/>
                        <path d="M4.5 8L7 10.5L11.5 5.5" stroke="#006D35" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <circle cx="8" cy="8" r="7.5" stroke="#C0C0C0" strokeWidth="1"/>
                      </svg>
                    )}
                    <span>{card.reqLabel}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="ac-columns">
        <div className="ac-left">
          <div className="ac-field">
            <label className="ac-label">{t("account.fullName")}</label>
            <div className="ac-input">
              {customer.displayName || [customer.firstName, customer.lastName].filter(Boolean).join(" ") || "—"}
            </div>
          </div>
          <div className="ac-field">
            <label className="ac-label">{t("account.email")}</label>
            <div className="ac-input">{customer.emailAddress?.emailAddress || "—"}</div>
          </div>
          <div className="ac-field-row">
            <div className="ac-field ac-field-half">
              <label className="ac-label">{t("account.phone")}</label>
              <div className="ac-input">{customer.phoneNumber?.phoneNumber || t("common.notProvided")}</div>
            </div>
            <div className="ac-field ac-field-half">
              <label className="ac-label">{t("account.location")}</label>
              <div className="ac-input">
                {customer.defaultAddress
                  ? [customer.defaultAddress.city, customer.defaultAddress.territoryCode].filter(Boolean).join(", ")
                  : "—"}
              </div>
            </div>
          </div>
        </div>

        <div className="ac-right">
          <div className="ac-wallet-card" data-tour="account-wallet">
            <div className="ac-wallet-header">
              <span className="ac-wallet-title">{t("account.yourWallet")}</span>
              <span className="ac-wallet-badge">
                {customer.wallet?.value ? t("account.active") : t("account.notConnected")}
              </span>
            </div>
            {customer.wallet?.value ? (
              <>
                <div className="ac-wallet-addr-box">
                  <div className="ac-wallet-accent" />
                  <div className="ac-wallet-addr-content">
                    <div className="ac-wallet-addr-text">
                      <span className="ac-wallet-network">{t("account.solanaNetwork")}</span>
                      <span className="ac-wallet-addr">
                        {customer.wallet.value.slice(0, 4)}..{customer.wallet.value.slice(-4)}
                      </span>
                    </div>
                  </div>
                </div>
                <a href={`/wallet?customer_id=${encodeURIComponent(customer.id)}&return=${encodeURIComponent("/inner#account")}`} className="ac-wallet-btn">
                  {t("account.changeWallet")}
                </a>
              </>
            ) : (
              <a href={`/wallet?customer_id=${encodeURIComponent(customer.id)}&return=${encodeURIComponent("/inner#account")}`} className="ac-wallet-btn">
                {t("account.connectWallet")}
              </a>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ============================================
// STYLES
// ============================================

const welcomeCardStyles = `
  .vip-welcome-card { margin:0 auto 20px;max-width:60%;width:100%;background:#fff;border:1px solid #E4E4E7;border-radius:10px;padding:20px;display:flex;align-items:flex-start;gap:14px;cursor:pointer;transition:opacity 0.2s; }
  .vip-welcome-card:hover { opacity:0.85; }
  .vip-welcome-icon { width:36px;height:36px;border-radius:8px;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0; }
  .vip-welcome-text h3 { font-size:14px;font-weight:700;color:#111;margin:0 0 4px; }
  .vip-welcome-text p { font-size:13px;color:#777;margin:0;line-height:1.5; }
  .vip-welcome-close { margin-left:auto;color:#bbb;font-size:18px;line-height:1;flex-shrink:0; }
  @media(min-width:769px){ .vip-welcome-card{display:none} }
`;

const layoutStyles = `
  .vip-layout { display: flex; min-height: calc(100dvh - 64px); }
  .vip-main {
    margin-left: 250px; flex: 1; min-width: 0;
    padding: 32px 40px; display: flex; flex-direction: column; align-items: center;
  }
  .vip-notice {
    max-width: 60%; width: 100%; padding: 12px 20px; border-radius: 8px;
    font-size: 14px; font-weight: 500; margin-bottom: 20px; cursor: pointer;
    text-align: center;
  }
  .vip-notice-ok { background: rgba(34,197,94,.08); border: 1px solid rgba(34,197,94,.3); color: #166534; }
  .vip-notice-err { background: rgba(239,68,68,.06); border: 1px solid rgba(239,68,68,.3); color: #991b1b; }
  /* Push the Zendesk launcher off the sidebar on desktop so it doesn't cover the logout button. */
  @media (min-width: 769px) {
    iframe[title="Button to launch messaging window"],
    iframe[title="Messaging window"],
    iframe[name="Messaging window"],
    iframe#launcher,
    iframe#webWidget {
      left: 270px !important;
    }
  }
  /* ── Responsive: split-screen / narrower desktop ──────────────────────
     Most page containers are capped at 60% of the viewport on big
     monitors. With the 250px sidebar + page padding that leaves the
     real content well under 700px once the user shrinks the window
     (e.g. two browsers side-by-side on a 1080p display), squishing
     2- and 3-column grids into unreadable strips. The moment we drop
     the 60% cap we also collapse the multi-column grids on Rewards,
     Dashboard, Collectibles and Showcase to a single column so the
     boxes stack vertically — this happens well before the sidebar
     moves to the top at 768px, fixing the awkward middle zone. */
  @media (max-width: 1400px) {
    .vip-welcome-card,
    .vip-notice,
    .mp-bar,
    .vr-hero,
    .cr-box,
    .rw-sort-row,
    .rw-grid,
    .db-grid,
    .db-separator,
    .db-welcome-video,
    .cg-grid,
    .sc-grid,
    .oh-hero,
    .oh-sort-row,
    .oh-list,
    .ac-hero,
    .ac-columns,
    .tr-status-box,
    .tr-cards-grid { max-width: 100%; }
    .rw-grid,
    .db-grid,
    .cg-grid,
    .sc-grid { grid-template-columns: 1fr; }
    .tr-cards-grid { grid-template-columns: 1fr 1fr; }
    .ac-columns { flex-direction: column; }
  }
  @media (max-width: 768px) {
    .vip-main { margin-left: 0; padding: 20px 16px; }
    .vip-main > * { max-width: 95% !important; }
  }
`;

const mintBarStyles = `
  .mp-bar { background:#fff;border:1px solid rgba(198,198,198,0.15);border-radius:8px;box-shadow:0 20px 40px rgba(26,28,28,0.06);padding:20px 24px 16px;margin:0 auto 24px;max-width:60%;width:100%; }
  .mp-top { display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:16px;gap:16px; }
  .mp-left { display:flex;flex-direction:column;gap:6px; }
  .mp-status-row { display:flex;align-items:center;gap:8px; }
  .mp-dot { width:8px;height:8px;border-radius:50%;background:#00451F;flex-shrink:0;box-shadow:0 0 6px 2px rgba(0,69,31,0.45);animation:mp-glow 2s ease-in-out infinite; }
  @keyframes mp-glow { 0%,100%{box-shadow:0 0 6px 2px rgba(0,69,31,0.45)} 50%{box-shadow:0 0 8px 3px rgba(0,69,31,0.6)} }
  .mp-status-label { font-size:12px;font-weight:700;letter-spacing:0.04em;color:#00451F;text-transform:uppercase; }
  .mp-nft-name { font-size:18px;font-weight:600;color:#111; }
  .mp-right { display:flex;align-items:baseline;gap:8px;flex-shrink:0; }
  .mp-right-label { font-size:11px;font-weight:700;letter-spacing:0.04em;color:#999;text-transform:uppercase; }
  .mp-right-value { font-size:14px;font-weight:500;color:#111; }
  .mp-tip { font-size:12px;color:#777;margin-top:2px;font-style:italic;animation:mp-tip-fade 0.5s ease-out; }
  @keyframes mp-tip-fade { from { opacity:0; transform:translateY(2px) } to { opacity:1; transform:none } }
  .mp-track { width:100%;height:6px;background:#F0F0F0;border-radius:3px;overflow:hidden; }
  .mp-patience { font-size:12px;line-height:1.5;color:#777;margin-top:10px; }
  .mp-fill { height:100%;background:#00451F;border-radius:3px;transition:width 1.2s cubic-bezier(0.22,1,0.36,1); }
  .mp-fill-active { background:linear-gradient(90deg,#00451F 0%,#1a7a3f 50%,#00451F 100%);background-size:200% 100%;animation:mp-shimmer 1.6s linear infinite; }
  @keyframes mp-shimmer { from { background-position:200% 0 } to { background-position:0 0 } }
  .mp-bottom { display:flex;align-items:center;justify-content:space-between;margin-top:10px; }
  .mp-txid { font-size:11px;font-weight:600;letter-spacing:0.03em;color:#aaa;text-transform:uppercase; }
  .mp-pct { font-size:12px;font-weight:700;color:#111;letter-spacing:0.03em;font-variant-numeric:tabular-nums;text-transform:uppercase; }
  @media(max-width:520px){ .mp-bar{padding:16px;max-width:100%} .mp-top{flex-direction:column;gap:12px} }
`;

const rewardsStyles = `
  .vr-hero { margin-bottom:28px;text-align:left;max-width:60%;width:100%; }
  .vr-title { font-size:28px;font-weight:800;color:#111;margin:0 0 8px;letter-spacing:-0.01em; }
  .vr-desc { font-size:15px;line-height:1.6;color:#777;margin:0; }
  .cr-box { background:#F0F0F0;border:1px solid rgba(198,198,198,0.15);border-radius:8px;box-shadow:0 20px 40px rgba(26,28,28,0.06);padding:32px;margin:0 auto 24px;max-width:60%;width:100%;display:flex;align-items:center;justify-content:space-between;gap:16px; }
  .cr-box-loading .cr-desc { color:#888; }
  .cr-loading-spinner { width:22px;height:22px;border:2px solid #DADADA;border-top-color:#111;border-radius:50%;animation:cr-spin 0.9s linear infinite;flex-shrink:0; }
  @keyframes cr-spin { to { transform: rotate(360deg); } }
  .cr-left { display:flex;flex-direction:column;gap:6px;flex:1;min-width:0; }
  .cr-title { font-size:22px;font-weight:700;color:#111;margin:0;line-height:1.3; }
  .cr-desc { font-size:14px;line-height:1.6;color:#666;margin:0; }
  .cr-btn { padding:12px 32px;background:#18181B;color:#fff;font-size:14px;font-weight:700;letter-spacing:0.05em;border:none;border-radius:8px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background 0.15s; }
  .cr-btn:hover { background:#2a2a2d; }
  .cr-btn:disabled { background:#888;cursor:not-allowed; }
  .rw-sort-row { display:flex;justify-content:flex-end;max-width:60%;width:100%;margin:0 auto 16px; }
  .rw-sort-text { font-size:12px;font-weight:400;color:#A1A1AA;letter-spacing:0.03em; }
  .rw-grid { display:grid;grid-template-columns:1fr 1fr;gap:32px;max-width:60%;width:100%;margin:0 auto 32px; }
  .rw-card { border-radius:16px;border:1px solid rgba(198,198,198,0.15);box-shadow:0 20px 40px rgba(26,28,28,0.06);background:#fff;overflow:hidden;display:flex;flex-direction:column; }
  .rw-img { height:200px;position:relative; }
  .rw-badge { position:absolute;top:14px;left:14px;padding:5px 12px;border-radius:6px;background:rgba(255,255,255,0.15);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.2);color:#fff;font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase; }
  .rw-badge-dark { background:rgba(0,0,0,0.4);border-color:rgba(0,0,0,0.2); }
  .rw-badge-green { background:#006D35;border-color:rgba(0,109,53,0.3); }
  .rw-badge-minted { background:rgba(0,100,0,0.5);border-color:rgba(0,200,0,0.3); }
  .rw-badge-progress { background:rgba(200,150,0,0.5);border-color:rgba(255,200,0,0.3); }
  .rw-badge-failed { background:rgba(200,0,0,0.5);border-color:rgba(255,0,0,0.3); }
  .rw-body { padding:24px;display:flex;flex-direction:column;flex:1; }
  .rw-name { font-size:20px;font-weight:700;color:#111;margin:0 0 8px;line-height:1.3; }
  .rw-location { font-size:12px;font-weight:500;color:#999;margin:0 0 10px;letter-spacing:0.01em; }
  .rw-desc { font-size:13.5px;line-height:1.6;color:#777;margin:0;flex:1; }
  .rw-divider { height:1px;background:#E4E4E7;margin:20px 0 16px; }
  .rw-footer { display:flex;align-items:flex-end;justify-content:space-between;gap:12px; }
  .rw-eligibility { display:flex;flex-direction:column;gap:2px; }
  .rw-elig-label { font-size:10px;font-weight:700;letter-spacing:0.06em;color:#aaa;text-transform:uppercase; }
  .rw-elig-value { font-size:13px;font-weight:600;color:#111; }
  .rw-order-btn { padding:10px 20px;background:#18181B;color:#fff;font-size:12px;font-weight:700;letter-spacing:0.04em;border:none;border-radius:8px;cursor:pointer;white-space:nowrap;flex-shrink:0;text-decoration:none;transition:background 0.15s; }
  .rw-order-btn:hover { background:#2a2a2d; }
  .rw-card-upcoming .rw-img { filter:blur(8px) brightness(0.7);transform:scale(1.05); }
  .rw-card-upcoming .rw-body { filter:blur(2px);opacity:0.65; }
  .rw-upcoming-overlay { position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.35);backdrop-filter:blur(4px);z-index:2; }
  .rw-upcoming-text { color:#fff;font-size:14px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;text-align:center;padding:0 16px;text-shadow:0 2px 8px rgba(0,0,0,0.4); }
  @media(max-width:520px){ .cr-box{flex-direction:column;align-items:flex-start;gap:16px} .cr-btn{width:100%;text-align:center} }
  @media(max-width:700px){ .rw-grid{grid-template-columns:1fr} }
  .rw-coming-soon { display:flex;align-items:center;justify-content:center;max-width:60%;width:100%;margin:0 auto 32px;padding:80px 24px;border-radius:16px;border:1px solid rgba(198,198,198,0.15);box-shadow:0 20px 40px rgba(26,28,28,0.06);background:#F0F0F0;min-height:280px; }
  .rw-coming-soon-text { color:#444;font-size:22px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;text-align:center; }
  @media(max-width:700px){ .rw-coming-soon{padding:56px 16px;min-height:200px} .rw-coming-soon-text{font-size:18px} }
`;

const dashboardStyles = `
  .db-grid { display:grid;grid-template-columns:2fr 1fr;gap:32px;max-width:60%;width:100%;margin:0 auto 32px;align-items:stretch; }
  .db-hero { display:flex;flex-direction:column;justify-content:center;gap:8px; }
  .db-title { font-size:42px;font-weight:900;color:#111;margin:0;letter-spacing:0.02em;line-height:1.1;text-transform:uppercase; }
  .db-desc { font-size:15px;line-height:1.65;color:#777;margin:0;max-width:480px; }
  .db-stat-card { background:#fff;border-radius:8px;padding:32px 28px;box-shadow:0 20px 40px rgba(26,28,28,0.06);border:1px solid rgba(198,198,198,0.15);display:flex;flex-direction:column;gap:8px;align-items:flex-end;justify-content:center; }
  .db-rank-row { display:flex;align-items:center;gap:12px;align-self:stretch; }
  .db-rank-img { width:48px;height:auto;object-fit:contain;display:block;flex-shrink:0;filter:drop-shadow(0 3px 8px rgba(0,0,0,0.08)); }
  .db-rank-text { display:flex;flex-direction:column;gap:2px;flex:1; }
  .db-rank-name { font-size:17px;font-weight:900;letter-spacing:0.03em;text-transform:uppercase;line-height:1; }
  .db-rank-name-btn { display:inline-flex;align-items:center;gap:6px;background:transparent;border:none;padding:0;cursor:pointer;color:#888;font:inherit;text-align:left; }
  .db-rank-name-btn:hover { color:#111; }
  .db-rank-name-btn:hover .db-rank-view { color:#111; }
  .db-rank-view { font-size:11px;font-weight:600;letter-spacing:0.04em;color:#888;text-transform:uppercase;transition:color 0.15s; }
  .db-rank-label { font-size:9px;font-weight:700;letter-spacing:0.08em;color:#999;text-transform:uppercase; }
  .db-stat-divider { width:100%;height:1px;background:rgba(228,228,231,0.7);margin:4px 0; }
  .db-stat-label { font-size:11px;font-weight:700;letter-spacing:0.08em;color:#999;text-transform:uppercase; }
  .db-stat-number { font-size:64px;font-weight:800;color:#111;line-height:1;font-variant-numeric:tabular-nums; }
  .db-separator { display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;max-width:60%;width:100%;margin:0 auto 24px; }
  .db-sep-title { font-size:13px;font-weight:700;color:#111;letter-spacing:0.04em; }
  .db-sep-sort { font-size:12px;font-weight:400;color:#A1A1AA;letter-spacing:0.03em; }
  .db-welcome-video { max-width:60%;width:100%;margin:0 auto 28px;display:flex;flex-direction:column;gap:10px; }
  .db-welcome-video-label { font-size:11px;font-weight:700;letter-spacing:0.08em;color:#999;text-transform:uppercase; }
  .db-welcome-video-frame { position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;border:1px solid rgba(198,198,198,0.15);box-shadow:0 20px 40px rgba(26,28,28,0.08); }
  .db-welcome-video-frame iframe { position:absolute;inset:0;width:100%;height:100%;border:0;display:block; }
  @media(max-width:700px){ .db-grid{grid-template-columns:1fr} .db-stat-card{align-items:flex-start} .db-stat-number{font-size:48px} .db-welcome-video{max-width:100%} }
`;

const collectiblesGridStyles = `
  .cg-grid { display:grid;grid-template-columns:2fr 1fr;gap:24px;max-width:60%;width:100%;margin:0 auto 32px; }
  .cg-featured { border-radius:8px;overflow:hidden; }
  .cg-featured-img { width:100%;height:320px;position:relative;background-size:cover;background-position:center; }
  .cg-featured-overlay { position:absolute;inset:0;background:linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.1) 50%, transparent 100%);display:flex;flex-direction:column;justify-content:flex-end;padding:24px; }
  .cg-featured-bottom { display:flex;align-items:flex-end;justify-content:space-between; }
  .cg-featured-left { display:flex;flex-direction:column;gap:6px; }
  .cg-edition-badge { display:inline-block;align-self:flex-start;padding:5px 12px;border-radius:12px;background:#006D35;color:#fff;font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:4px; }
  .cg-featured-title { font-size:22px;font-weight:800;color:#fff;margin:0;letter-spacing:0.01em; }
  .cg-featured-date { font-size:13px;color:rgba(255,255,255,0.6);margin:0;font-weight:500; }
  .cg-arrow-btn { width:44px;height:44px;border-radius:10px;background:#fff;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform 0.15s,background 0.15s;flex-shrink:0;text-decoration:none; }
  .cg-arrow-btn:hover { background:#f0f0f0;transform:translateY(-1px); }
  .cg-next { background:#fff;border-radius:8px;padding:24px;display:flex;flex-direction:column;justify-content:center;text-align:left; }
  .cg-next-label { font-size:11px;font-weight:700;letter-spacing:0.06em;color:#999;text-transform:uppercase;margin:0 0 8px; }
  .cg-next-title { font-size:20px;font-weight:800;color:#111;margin:0 0 8px;letter-spacing:0.01em; }
  .cg-next-desc { font-size:13.5px;line-height:1.55;color:#777;margin:0 0 20px; }
  .cg-next-bar { width:100%;height:6px;background:#E8E8E8;border-radius:3px;overflow:hidden; }
  .cg-next-bar-fill { height:100%;background:#006D35;border-radius:3px;transition:width 0.4s ease-out; }
  .cg-next-bar-info { display:flex;align-items:center;justify-content:space-between;margin-top:8px; }
  .cg-next-bar-label { font-size:10px;font-weight:700;letter-spacing:0.05em;color:#999;text-transform:uppercase; }
  .cg-next-bar-pct { font-size:12px;font-weight:700;color:#111;font-variant-numeric:tabular-nums; }
  @media(max-width:700px){ .cg-grid{grid-template-columns:1fr} .cg-featured-img{height:240px} }
  .dd-soon-wrap { position:relative;max-width:60%;width:100%;margin:0 auto 32px;border-radius:8px;overflow:hidden; }
  .dd-soon-blur { filter:blur(14px) brightness(0.95);pointer-events:none;user-select:none; }
  .dd-soon-blur .cg-grid { margin:0;max-width:100%; }
  .dd-soon-overlay { position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.18);backdrop-filter:blur(2px); }
  .dd-soon-text { color:#fff;font-size:24px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;text-align:center;padding:0 16px;text-shadow:0 2px 12px rgba(0,0,0,0.5); }
  @media(max-width:700px){ .dd-soon-text{font-size:18px} }
`;

const showcaseStyles = `
  .sc-grid { display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;max-width:60%;width:100%;margin:0 auto 32px; }
  .sc-card { border-radius:12px;overflow:hidden;position:relative;aspect-ratio:1.3;text-decoration:none;display:block;transition:transform 0.2s ease, box-shadow 0.2s ease; }
  .sc-card-link:hover { transform:translateY(-3px);box-shadow:0 16px 36px rgba(26,28,28,0.16); }
  .sc-img { width:100%;height:100%;background-size:cover;background-position:center;display:flex;align-items:center;justify-content:center; }
  .sc-icon-wrap { display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.25)); }
  .sc-label { position:absolute;bottom:16px;left:16px;right:16px;font-size:13px;font-weight:700;color:#fff;letter-spacing:0.02em;text-shadow:0 1px 4px rgba(0,0,0,0.5);line-height:1.3; }
  .sc-card-soon { cursor:not-allowed; }
  .sc-card-soon .sc-img { filter:blur(6px) brightness(0.7);transform:scale(1.06); }
  .sc-card-soon .sc-label { display:none; }
  .sc-soon-overlay { position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.35);backdrop-filter:blur(2px); }
  .sc-soon-text { color:#fff;font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;text-align:center;padding:0 16px;text-shadow:0 2px 8px rgba(0,0,0,0.5); }
  @media(max-width:700px){ .sc-grid{grid-template-columns:1fr} }
`;

const ordersStyles = `
  .oh-hero { margin-bottom:28px;text-align:left;max-width:60%;width:100%; }
  .oh-title { font-size:32px;font-weight:800;color:#111;margin:0 0 10px;letter-spacing:-0.01em; }
  .oh-desc { font-size:15px;line-height:1.6;color:#777;margin:0;max-width:480px; }
  .oh-sort-row { display:flex;justify-content:flex-end;max-width:60%;width:100%;margin:0 auto 16px; }
  .oh-sort-text { font-size:12px;font-weight:400;color:#A1A1AA;letter-spacing:0.03em; }
  .oh-list { display:flex;flex-direction:column;gap:24px;max-width:60%;width:100%; }
  .oh-card { background:#F3F3F3;border-radius:16px;border:1px solid rgba(198,198,198,0.1);overflow:hidden; }

  /* Order header */
  .oh-order-header { display:flex;align-items:center;justify-content:space-between;padding:16px 24px;border-bottom:1px solid rgba(198,198,198,0.15); }
  .oh-order-num { font-size:11px;font-weight:700;letter-spacing:0.05em;color:#999;text-transform:uppercase; }
  .oh-date { font-size:13px;color:#999;margin:0;font-weight:500; }

  /* Individual line items */
  .oh-items { display:flex;flex-direction:column; }
  .oh-item { display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 24px;border-bottom:1px solid rgba(198,198,198,0.08); }
  .oh-item:last-child { border-bottom:none; }
  .oh-item-left { display:flex;align-items:center;gap:14px;flex:1;min-width:0; }
  .oh-item-right { flex-shrink:0; }
  .oh-product-img { width:72px;height:72px;border-radius:10px;flex-shrink:0; }
  .oh-info { display:flex;flex-direction:column;gap:2px;min-width:0; }
  .oh-product-name { font-size:15px;font-weight:700;color:#111;margin:0;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap; }
  .oh-variant { font-size:12px;color:#999;margin:0; }

  /* Right side: collectible earned */
  .oh-right {
    display: flex;
    align-items: center;
    gap: 12px;
    background: #fff;
    border-radius: 12px;
    padding: 12px 16px;
    flex-shrink: 0;
  }
  .oh-right-pending {
    background: #F9F9F9;
  }
  .oh-right-failed {
    background: rgba(239,68,68,0.04);
    border: 1px solid rgba(239,68,68,0.1);
  }
  .oh-collectible-img {
    position: relative;
    width: 40px;
    height: 40px;
    border-radius: 8px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: #0f0a1f;
  }
  .oh-nft-fallback {
    position: absolute;
    inset: 0;
    z-index: 0;
  }
  .oh-nft-overlay {
    position: absolute;
    inset: 0;
    z-index: 1;
    transition: opacity 0.35s ease;
  }
  .oh-collectible-icon {
    color: rgba(255,255,255,0.7);
    font-size: 16px;
  }
  .oh-pending-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .oh-minting-spinner {
    width: 22px;
    height: 22px;
    border: 2px solid #E4E4E7;
    border-top-color: #111;
    border-radius: 50%;
    animation: oh-spin 1s linear infinite;
  }
  @keyframes oh-spin { to { transform: rotate(360deg); } }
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
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .oh-legacy-tag {
    font-size: 9px;
    font-weight: 800;
    color: #D97706;
    background: rgba(245,158,11,0.08);
    padding: 1px 5px;
    border-radius: 3px;
    letter-spacing: 0.04em;
  }
  .oh-collectible-name {
    font-size: 13px;
    font-weight: 600;
    color: #111;
  }
  .oh-pending-name {
    color: #bbb;
  }
  .oh-arrow {
    width: 30px;
    height: 30px;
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
    .oh-hero, .oh-list { max-width: 100%; }
    .oh-item {
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
    .oh-item-right {
      width: 100%;
    }
    .oh-right {
      width: 100%;
      justify-content: center;
    }
  }
  .oh-inline-link { color:#555;font-weight:600;text-decoration:underline;text-underline-offset:2px; }
  .oh-inline-link:hover { color:#006D35; }
  .oh-shopify-sub { font-size:12px;color:#999;line-height:1.5;margin:6px 0 0;max-width:480px; }
  .oh-shopify-contact { color:#111;font-weight:600;text-decoration:underline;text-underline-offset:2px; }
  .oh-shopify-contact:hover { color:#006D35; }
  .oh-nft-media {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .oh-nft-shimmer {
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.12) 50%, rgba(255,255,255,0.04) 75%);
    background-size: 200% 100%;
    animation: oh-shimmer 1.4s ease-in-out infinite;
    border-radius: 8px;
  }
  @keyframes oh-shimmer { to { background-position: -200% 0; } }
`;

const accountStyles = `
  .ac-hero { margin-bottom:32px;text-align:left;max-width:60%;width:100%; }
  .ac-title { font-size:32px;font-weight:800;color:#111;margin:0 0 10px;letter-spacing:-0.01em; }
  .ac-desc { font-size:15px;line-height:1.6;color:#777;margin:0;max-width:420px; }
  .ac-columns { display:flex;gap:32px;max-width:60%;width:100%; }
  .ac-left { flex:0 0 60%;display:flex;flex-direction:column;gap:0; }
  .ac-right { flex:0 0 40%; }
  .ac-field { border:none;padding:0;margin-bottom:20px; }
  .ac-label { display:block;font-size:10px;font-weight:700;letter-spacing:0.06em;color:#999;text-transform:uppercase;margin-bottom:8px; }
  .ac-input { font-size:15px;font-weight:500;color:#111;padding:14px 16px;background:#fff;border:1px solid rgba(228,228,231,0.5);border-radius:8px;box-shadow:0 2px 8px rgba(228,228,231,0.5); }
  .ac-field-row { display:flex;gap:16px; }
  .ac-field-half { flex:1; }
  .ac-wallet-card { background:#F3F3F3;border-radius:8px;padding:24px;display:flex;flex-direction:column; }
  .ac-wallet-header { display:flex;align-items:center;justify-content:space-between;margin-bottom:20px; }
  .ac-wallet-title { font-size:12px;font-weight:700;letter-spacing:0.06em;color:#555;text-transform:uppercase; }
  .ac-wallet-badge { font-size:10px;font-weight:800;letter-spacing:0.06em;color:#111;background:#fff;border:1px solid #E4E4E7;padding:4px 10px;border-radius:4px;text-transform:uppercase; }
  .ac-wallet-addr-box { display:flex;align-items:stretch;background:#fff;border-radius:4px;overflow:hidden;margin-bottom:16px; }
  .ac-wallet-accent { width:4px;background:#111;flex-shrink:0; }
  .ac-wallet-addr-content { display:flex;align-items:center;gap:12px;padding:14px 16px;flex:1; }
  .ac-wallet-addr-text { display:flex;flex-direction:column;gap:2px; }
  .ac-wallet-network { font-size:10px;font-weight:700;letter-spacing:0.06em;color:#999;text-transform:uppercase; }
  .ac-wallet-addr { font-size:15px;font-weight:600;color:#111;font-family:'SF Mono','Menlo','Consolas',monospace; }
  .ac-wallet-btn { display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;background:#111;color:#fff;font-size:13px;font-weight:700;letter-spacing:0.05em;border:none;border-radius:0;cursor:pointer;transition:background 0.15s;margin-bottom:0;text-decoration:none;text-transform:uppercase; }
  .ac-wallet-btn:hover { background:#222; }
  @media(max-width:700px){ .ac-hero,.ac-columns{max-width:100%} .ac-columns{flex-direction:column} .ac-left,.ac-right{flex:1} .ac-field-row{flex-direction:column;gap:0} }
  .ac-inline-link { color:#555;font-weight:600;text-decoration:underline;text-underline-offset:2px; }
  .ac-inline-link:hover { color:#006D35; }
  .ac-shopify-sub { font-size:12px;color:#999;line-height:1.5;margin:6px 0 0;max-width:420px; }
  .ac-shopify-contact { color:#111;font-weight:600;text-decoration:underline;text-underline-offset:2px; }
  .ac-shopify-contact:hover { color:#006D35; }
`;

const tierStyles = `
  /* ── Tier Status Box ──────────────────────── */
  .tr-status-box {
    background: #F3F3F3;
    border: 1px solid rgba(198,198,198,0.2);
    border-radius: 8px;
    box-shadow: 0 20px 40px rgba(26,28,28,0.06);
    padding: 28px 32px 24px;
    margin: 0 auto 28px;
    max-width: 60%;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .tr-status-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
    width: 100%;
  }
  .tr-status-left { display:flex;flex-direction:column;gap:8px;flex:1;min-width:0; }
  .tr-active-row { display:flex;align-items:center;gap:8px;margin-bottom:2px; }
  .tr-active-dot { width:8px;height:8px;border-radius:50%;background:#006D35;flex-shrink:0;box-shadow:0 0 6px 2px rgba(0,109,53,0.4);animation:tr-dot-pulse 2.2s ease-in-out infinite; }
  @keyframes tr-dot-pulse { 0%,100%{box-shadow:0 0 6px 2px rgba(0,109,53,0.4)} 50%{box-shadow:0 0 10px 4px rgba(0,109,53,0.6)} }
  .tr-active-label { font-size:11px;font-weight:800;letter-spacing:0.07em;color:#006D35;text-transform:uppercase; }
  .tr-status-heading { font-size:22px;font-weight:800;color:#111;margin:0;line-height:1.25;letter-spacing:-0.01em; }
  .tr-status-tier-name { font-weight:900; }
  .tr-status-sub { font-size:13.5px;color:#666;margin:0;font-weight:500; }
  .tr-status-max { color:#006D35;font-weight:600; }

  /* Progress section */
  .tr-progress-wrap { margin-top:8px; }
  .tr-progress-header { display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:10px; }
  .tr-progress-meta { display:flex;gap:24px; }
  .tr-progress-stat { display:flex;flex-direction:column;gap:2px; }
  .tr-progress-stat-num { font-size:22px;font-weight:800;color:#111;line-height:1;font-variant-numeric:tabular-nums; }
  .tr-progress-stat-label { font-size:9px;font-weight:700;letter-spacing:0.07em;color:#999;text-transform:uppercase; }
  .tr-progress-pct { font-size:11px;font-weight:800;letter-spacing:0.05em;color:#888;text-transform:uppercase;flex-shrink:0;padding-bottom:2px; }
  .tr-progress-bar { width:100%;height:7px;background:#E8E8E8;border-radius:3px;overflow:hidden; }
  .tr-progress-fill { height:100%;background:#00451F;border-radius:3px;transition:width 0.7s cubic-bezier(0.25,0.46,0.45,0.94); }

  /* Badge on right — sits higher so progress bar runs under the tier */
  .tr-status-badge { flex-shrink:0;display:flex;align-items:flex-start;justify-content:center;margin-top:-8px;margin-right:-4px; }
  .tr-status-img { width:132px;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.08)); }

  /* ── Tier Cards Grid ──────────────────────── */
  .tr-cards-grid {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 20px;
    max-width: 60%;
    width: 100%;
    margin: 0 auto 36px;
  }
  /* Cards: sharp corners, no overflow hidden so the CURRENT label can sit on the border */
  .tr-card {
    position: relative;
    border-radius: 0;
    border: 1px solid #E4E4E7;
    background: #fff;
    display: flex;
    flex-direction: column;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
  }
  .tr-card:hover { transform:translateY(-3px);box-shadow:0 24px 48px rgba(26,28,28,0.1); }
  .tr-card-current {
    border: 2px solid #111;
    box-shadow: 0 12px 36px rgba(26,28,28,0.1);
  }
  /* CURRENT label sits centered on the top border line */
  .tr-card-current-label {
    position: absolute;
    top: 0;
    left: 50%;
    transform: translate(-50%, -50%);
    background: #111;
    color: #fff;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    padding: 5px 14px;
    white-space: nowrap;
    border-radius: 0;
    line-height: 1;
  }
  .tr-card-body { padding: 24px 24px 28px; display:flex; flex-direction:column; flex:1; }
  .tr-card-level { font-size:9px;font-weight:700;letter-spacing:0.1em;color:#aaa;text-transform:uppercase;margin-bottom:4px; }
  .tr-card-name { font-size:28px;font-weight:900;margin:0 0 0;letter-spacing:0.02em;text-transform:uppercase; }
  .tr-card-badge-wrap { display:flex;justify-content:center;margin:20px 0 12px; }
  .tr-card-img { width:160px;height:auto;object-fit:contain;display:block;filter:drop-shadow(0 8px 20px rgba(0,0,0,0.08)); }
  .tr-card-divider { height:1px;background:#E4E4E7;margin:16px 0 12px; }
  .tr-card-section { font-size:9px;font-weight:700;letter-spacing:0.08em;color:#aaa;text-transform:uppercase;display:block;margin-bottom:10px; }
  .tr-card-reqs { display:flex;flex-direction:column;gap:8px; }
  .tr-card-req { display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:#555; }
  .tr-req-met { color:#111; }
  .tr-card-benefits { display:flex;flex-direction:column;gap:8px; }
  .tr-card-benefit { display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:#111; }

  /* ── Responsive ───────────────────────────── */
  @media(max-width:980px) {
    .tr-status-box { max-width:90%; }
    .tr-cards-grid { max-width:90%; grid-template-columns:1fr 1fr; }
  }
  @media(max-width:768px) {
    .tr-status-box { gap:18px;max-width:100%;padding:22px 20px; }
    .tr-status-top { gap:14px; }
    .tr-status-img { width:90px; }
    .tr-status-badge { margin-top:-4px; }
    .tr-status-heading { font-size:18px; }
    .tr-cards-grid { grid-template-columns:1fr !important;max-width:100%; }
    .tr-card-img { width:140px; }
    .tr-card-name { font-size:22px; }
    .tr-progress-header { flex-wrap:wrap;gap:10px; }
  }
  @media(max-width:480px) {
    .tr-status-img { width:72px; }
  }
`;

const premiumStyles = `
  /* ── Section entrance ───────────────────────── */
  @keyframes vip-enter {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0);    }
  }
  .vr-hero  { animation: vip-enter 0.28s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .cr-box   { animation: vip-enter 0.28s 0.06s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .rw-grid  { animation: vip-enter 0.28s 0.12s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .oh-hero  { animation: vip-enter 0.28s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .oh-list  { animation: vip-enter 0.28s 0.08s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .ac-hero  { animation: vip-enter 0.28s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .tr-status-box { animation: vip-enter 0.28s 0.05s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .tr-cards-grid { animation: vip-enter 0.28s 0.10s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .ac-columns { animation: vip-enter 0.28s 0.16s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .db-grid  { animation: vip-enter 0.28s cubic-bezier(0.25,0.46,0.45,0.94) both; }
  .db-separator,.cg-grid,.sc-grid { animation: vip-enter 0.28s 0.10s cubic-bezier(0.25,0.46,0.45,0.94) both; }

  /* ── Stat number spring ─────────────────────── */
  @keyframes stat-spring {
    from { opacity:0; transform:scale(0.82); }
    to   { opacity:1; transform:scale(1);    }
  }
  .db-stat-number { animation: stat-spring 0.5s 0.18s cubic-bezier(0.34,1.56,0.64,1) both; }

  /* ── Reward card hover lift ─────────────────── */
  .rw-card { transition: transform 0.22s ease, box-shadow 0.22s ease; }
  .rw-card:hover { transform: translateY(-3px); box-shadow: 0 32px 56px rgba(26,28,28,0.11); }

  /* ── Order card hover lift ──────────────────── */
  .oh-card { transition: transform 0.2s ease, box-shadow 0.2s ease; }
  .oh-card:hover { transform: translateY(-1px); box-shadow: 0 12px 32px rgba(26,28,28,0.07); }

  /* ── Wallet card subtle glow ────────────────── */
  .ac-wallet-card { transition: box-shadow 0.22s ease; }
  .ac-wallet-card:hover { box-shadow: 0 10px 36px rgba(0,0,0,0.08); }

  /* ── Dashboard stat card hover ──────────────── */
  .db-stat-card { transition: transform 0.2s ease, box-shadow 0.2s ease; }
  .db-stat-card:hover { transform: translateY(-2px); box-shadow: 0 16px 40px rgba(26,28,28,0.09); }

  /* ── Claim button shimmer ───────────────────── */
  .cr-btn { position:relative; overflow:hidden; }
  .cr-btn::after {
    content:''; position:absolute; top:0; left:-80%; width:55%; height:100%;
    background:linear-gradient(105deg, transparent, rgba(255,255,255,0.09), transparent);
    transform:skewX(-18deg); transition:left 0.55s ease;
  }
  .cr-btn:not(:disabled):hover::after { left:140%; }

  /* ── Wallet connect button shimmer ──────────── */
  .ac-wallet-btn { position:relative; overflow:hidden; }
  .ac-wallet-btn::after {
    content:''; position:absolute; top:0; left:-80%; width:55%; height:100%;
    background:linear-gradient(105deg, transparent, rgba(255,255,255,0.07), transparent);
    transform:skewX(-18deg); transition:left 0.55s ease;
  }
  .ac-wallet-btn:hover::after { left:140%; }

  /* ── Featured drop arrow button ─────────────── */
  .cg-arrow-btn { transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.15s ease !important; }
  .cg-arrow-btn:hover { transform: translateY(-2px) scale(1.06) !important; box-shadow: 0 8px 20px rgba(0,0,0,0.12) !important; }

  /* ── Notify bar smooth dismiss ──────────────── */
  .vip-notice { transition: opacity 0.2s ease; }
  .vip-notice:hover { opacity: 0.85; }
`;