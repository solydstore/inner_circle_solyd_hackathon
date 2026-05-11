// ============================================
// VIP CONTENT DATA — Single source of truth
// ============================================
//
// WELCOME VIDEO (Dashboard, above Monolith Series):
//   Paste your YouTube video URL below. Works with private/unlisted videos.
//   Accepts: https://www.youtube.com/watch?v=VIDEO_ID
//            https://youtu.be/VIDEO_ID
//            https://www.youtube.com/embed/VIDEO_ID
//   Leave as empty string ("") to hide the welcome video block.
export const WELCOME_VIDEO_URL = "https://www.youtube.com/watch?v=gpg-7oJP_S0";

/** Convert any YouTube URL into an embeddable URL, or null if not parseable. */
export function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  // youtu.be/VIDEO_ID
  let m = trimmed.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/);
  if (m) return `https://www.youtube.com/embed/${m[1]}`;
  // youtube.com/watch?v=VIDEO_ID
  m = trimmed.match(/[?&]v=([A-Za-z0-9_-]{6,})/);
  if (m) return `https://www.youtube.com/embed/${m[1]}`;
  // youtube.com/embed/VIDEO_ID
  m = trimmed.match(/youtube\.com\/embed\/([A-Za-z0-9_-]{6,})/);
  if (m) return `https://www.youtube.com/embed/${m[1]}`;
  return null;
}

//
// HOW TO USE:
//   - Add/remove/edit items in the `drops` and `rewards` arrays below.
//   - The dashboard and rewards pages read from these arrays automatically.
//   - Items are auto-sorted by date (newest first).
//   - Items outside their start/end window are filtered out.
//
// FUTURE: Replace this file with an API call to your backend.
//   The types below are your API contract — keep them stable.
// ============================================

// --- DROPS (Dashboard) ---

export type Drop = {
  id: string;
  /** What kind of card to render */
  type: "featured" | "upcoming" | "showcase" | "redeem";
  /** Display title */
  title: string;
  /** Badge text (e.g. "LIMITED EDITION", "NEW") */
  badge?: string;
  /** Badge color override — defaults to #006D35 */
  badgeColor?: string;
  /** Short description */
  description?: string;
  /** Date label shown on card (e.g. "OCT 24, 2025") */
  dateLabel?: string;
  /** CSS gradient or image URL for card background */
  background: string;
  /** External link (e.g. to store page) */
  link?: string;
  /** For "upcoming" type: allocation percentage (0-100) */
  allocationPercent?: number;
  /** When this drop becomes visible (ISO date string) */
  startDate: string;
  /** When this drop stops being visible (ISO date string, null = forever) */
  endDate: string | null;
  /** Manual sort order — lower = first. Items with same order sort by startDate desc */
  sortOrder?: number;
  /** Set to false to hide without deleting */
  active: boolean;
};

// --- REWARDS ---

export type Reward = {
  id: string;
  /** Reward name */
  name: string;
  /** Description text */
  description: string;
  /** Badge text (e.g. "LEGENDARY", "EXCLUSIVE", "NEW") */
  badge: string;
  /** Badge style variant */
  badgeStyle: "light" | "dark" | "green";
  /** CSS gradient or color for card image area */
  background: string;
  /** Optional image URL — if set, used instead of gradient */
  image?: string;
  /** Left label (e.g. "ELIGIBILITY", "REQUIRES") */
  eligibilityLabel: string;
  /** Left value (e.g. "Member Rank #04+", "Penguin Case") */
  eligibilityValue: string;
  /** Link for the action button (null = no link) */
  link?: string;
  /** Action button text — defaults to "VIEW ORDER" */
  buttonText?: string;
  /** When this reward becomes visible */
  startDate: string;
  /** When this reward expires (null = forever) */
  endDate: string | null;
  /** Manual sort order — lower = first */
  sortOrder?: number;
  /** Set to false to hide without deleting */
  active: boolean;
};

// --- SHOWCASE (the 3 cards below the featured drop) ---

export type ShowcaseCard = {
  type: "link" | "soon";
  /** Card label (e.g. "Join the Discord Community") */
  label: string;
  /** Brand/icon to render inside the cube */
  icon?: "discord" | "x";
  /** External link (opens in a new tab). Required for type "link". */
  href?: string;
  /** Background gradient/color for the cube. */
  background: string;
};

// ============================================
// DATA — Edit below
// ============================================

export const drops: Drop[] = [
  {
    id: "new-case-drop-oct25",
    type: "featured",
    title: "NEW CASE DROP",
    badge: "LIMITED EDITION",
    dateLabel: "OCT 24, 2025",
    background: "linear-gradient(135deg, #2a2a2a 0%, #3d3d3d 50%, #1a1a1a 100%)",
    link: "https://solyd.store",
    startDate: "2025-10-01T00:00:00Z",
    endDate: null,
    sortOrder: 1,
    active: true,
  },
  {
    id: "monolith-series-ii",
    type: "upcoming",
    title: "MONOLITH SERIES II",
    description: "Exclusive early access for all VIP members starts in 48h",
    allocationPercent: 75,
    background: "#fff",
    startDate: "2025-10-20T00:00:00Z",
    endDate: null,
    sortOrder: 1,
    active: true,
  },
  // Example: add more drops here
  // {
  //   id: "genesis-collection",
  //   type: "featured",
  //   title: "GENESIS COLLECTION",
  //   badge: "EXCLUSIVE",
  //   dateLabel: "JAN 15, 2026",
  //   background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)",
  //   link: "https://solyd.store/genesis",
  //   startDate: "2026-01-10T00:00:00Z",
  //   endDate: "2026-03-01T00:00:00Z",
  //   sortOrder: 0,
  //   active: true,
  // },
];

export const rewards: Reward[] = [
  {
    id: "camoflower",
    name: "Camoflower Case",
    description:
      "A unique high-fidelity 3D tiger representing strength and digital sovereignty. Limited to eligible VIP members.",
    badge: "LEGENDARY",
    badgeStyle: "light",
    background: "linear-gradient(135deg, #2d1b4e 0%, #1a3a2a 50%, #3b2d5e 100%)",
    eligibilityLabel: "ELIGIBILITY",
    eligibilityValue: "Member Rank #04+",
    startDate: "2025-01-01T00:00:00Z",
    endDate: null,
    sortOrder: 1,
    active: true,
  },
  {
    id: "geomorph",
    name: "Geomorph Case",
    description:
      "Unlock early access to the upcoming SOLYD Genesis hardware line. Available exclusively for Penguin Case holders.",
    badge: "EXCLUSIVE",
    badgeStyle: "dark",
    background: "linear-gradient(135deg, #3a3a3a 0%, #555 40%, #2a2a2a 100%)",
    eligibilityLabel: "REQUIRES",
    eligibilityValue: "Penguin Case",
    startDate: "2025-01-01T00:00:00Z",
    endDate: null,
    sortOrder: 2,
    active: true,
  },
  // Example: add more rewards here
  // {
  //   id: "early-access-q1",
  //   name: "Early Access Pass",
  //   description: "Get 24h early access to all Q1 2026 drops before public sale.",
  //   badge: "NEW",
  //   badgeStyle: "green",
  //   background: "linear-gradient(135deg, #065f46 0%, #047857 50%, #059669 100%)",
  //   eligibilityLabel: "REQUIRES",
  //   eligibilityValue: "Any SOLYD Case",
  //   startDate: "2026-01-01T00:00:00Z",
  //   endDate: "2026-04-01T00:00:00Z",
  //   sortOrder: 0,
  //   active: true,
  // },
];

// --- EVENTS (Rewards & Events page) ---
//
// Each event renders as a card matching the rewards layout. The "Ended" button
// links to an X (Twitter) post recapping the event. Set `image` to a URL to
// use a cover image, otherwise a `background` gradient is rendered.
export type EventItem = {
  id: string;
  name: string;
  description: string;
  /** ISO date string used to label the card (e.g. "DEC 2024"). Optional. */
  dateLabel?: string;
  /** Short physical or online location to display under the event name. Optional. */
  location?: string;
  /** Cover image URL (preferred). Falls back to `background` if absent. */
  image?: string;
  /** CSS gradient/color used when no image is provided. */
  background: string;
  /** Link to the X (Twitter) post for this event. */
  xLink: string;
  /** Set to true to render the blurred "Next event coming soon" placeholder. */
  upcoming?: boolean;
};

export const events: EventItem[] = [
  {
    id: "easter-mania-2026",
    name: "Easter Mania",
    description:
      "A 12 day Easter Egg hunt on X (Twitter) bringing back the fun and excitement to the ecosystem. Hidden codes were planted across our posts and partner content, each unlocking discounts and SKR tokens as rewards. The campaign closed with 1,500 total entries, with raffle prizes including SOLYD cases, a Play Solana device and merch.",
    dateLabel: "APR 2026",
    image: "https://cdn.shopify.com/s/files/1/0897/9084/1174/files/easter_mania.png?v=1777901097",
    background: "linear-gradient(135deg, #2d4a1d 0%, #4f7a2a 50%, #1a2a0e 100%)",
    xLink: "https://x.com/SOLYD_STORE/status/2040067042154619122",
  },
  {
    id: "advent-calendar-2025",
    name: "SOLYD Advent Calendar",
    description:
      "24 days of giving back to the community. SOLYD case holders unlocked raffles and rewards through their digital collectibles. One partner was featured each day across the Solana ecosystem, including Pudgy Penguins, Backpack, Solana Mobile and Unruggable.",
    dateLabel: "DEC 2025",
    location: "Online · advent.solyd.store",
    image: "https://cdn.shopify.com/s/files/1/0897/9084/1174/files/ac_pudgy.png?v=1777901371",
    background: "linear-gradient(135deg, #4a1d1d 0%, #7a2a2a 50%, #2a0e0e 100%)",
    xLink: "https://x.com/SOLYD_STORE/status/1994799265210929468",
  },
  {
    id: "solana-breakpoint-2025",
    name: "Solana Breakpoint 2025",
    description:
      "Solana's flagship global conference and the first ever Breakpoint hosted in the Middle East. The event gathered 6,000+ attendees from 100+ countries, with 120+ speakers across 2 main stages. SOLYD brought a legendary magician alongside and filled the Etihad Arena with magic for three straight days. Even Toly couldn't believe our tricks!",
    dateLabel: "DEC 2025",
    location: "Etihad Arena, Abu Dhabi, UAE",
    image: "https://cdn.shopify.com/s/files/1/0897/9084/1174/files/breakpoint_team.jpg?v=1777901254",
    background: "linear-gradient(135deg, #1a2d4a 0%, #2a4f7a 50%, #0e1a2a 100%)",
    xLink: "https://x.com/SOLYD_STORE",
  },
  {
    id: "solana-apex-budapest-2025",
    name: "Solana APEX Budapest",
    description:
      "The largest Solana event in Europe and the closing summit of a regional Startup Village circuit that ran through London, Berlin, Paris, Dublin, Warsaw and Split. SOLYD took the stage as a homegrown Hungarian project building on Solana.",
    dateLabel: "JUN 2025",
    location: "Várkert Bazár, Budapest, Hungary",
    image: "https://cdn.shopify.com/s/files/1/0897/9084/1174/files/apex_stage.png?v=1777901435",
    background: "linear-gradient(135deg, #4a1d3a 0%, #7a2a5e 50%, #2a0e1f 100%)",
    xLink: "https://x.com/SOLYD_STORE",
  },
  {
    id: "solana-accelerate-nyc-2025",
    name: "Solana Accelerate NYC",
    description:
      "SOLYD performed the first ever Solana transaction in space and we showcased it during Accelerate NYC. A weather balloon lifted a Solana Seeker fitted with a SOLYD case to near space altitude, where a custom built robotic stylus executed a live on chain transaction. The capsule landed safely and the case was later auctioned by Nom from BONK.",
    dateLabel: "MAY 2025",
    location: "New York City, USA",
    image: "https://cdn.shopify.com/s/files/1/0897/9084/1174/files/space_bonk_2.png?v=1777901541",
    background: "linear-gradient(135deg, #1d4a3a 0%, #2a7a5e 50%, #0e2a1f 100%)",
    xLink: "https://x.com/SOLYD_STORE/status/1925555010659553692",
  },
  {
    id: "catstanbul-2025",
    name: "Catstanbul",
    description:
      "Jupiter's inaugural Jupiverse conference on the Bosphorus shore. SOLYD ran a game on the ground and gave away free phone cases, tokens and merch to participants. The event closed with the live ceremonial burn of 30% of the total $JUP supply.",
    dateLabel: "JAN 2025",
    location: "Divan Kuruçeşme, Istanbul, Turkey",
    image: "https://cdn.shopify.com/s/files/1/0897/9084/1174/files/beni_pitch.png?v=1777901597",
    background: "linear-gradient(135deg, #4a2d1d 0%, #7a4f2a 50%, #2a1a0e 100%)",
    xLink: "https://x.com/SOLYD_STORE/status/1884304467321106522",
  },
];

export const showcaseCards: ShowcaseCard[] = [
  {
    type: "link",
    label: "Join the Discord Community",
    icon: "discord",
    href: "https://discord.gg/solyd",
    background: "linear-gradient(145deg, #5865F2 0%, #4752C4 50%, #3C45A5 100%)",
  },
  {
    type: "link",
    label: "Join our X community",
    icon: "x",
    href: "https://x.com/SOLYD_STORE",
    background: "linear-gradient(145deg, #1f1f1f 0%, #0f0f0f 50%, #000 100%)",
  },
  {
    type: "soon",
    label: "Available Soon",
    background: "linear-gradient(145deg, #2a2a2a 0%, #3a3a3a 50%, #1a1a1a 100%)",
  },
];

// ============================================
// HELPERS — Used by components to get filtered/sorted data
// ============================================

const now = () => new Date().toISOString();

/** Get all visible drops, filtered by date window + active flag, sorted */
export function getActiveDrops(): Drop[] {
  const n = now();
  return drops
    .filter((d) => d.active && d.startDate <= n && (!d.endDate || d.endDate > n))
    .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99) || b.startDate.localeCompare(a.startDate));
}

/** Get the current featured drop (first active "featured" type) */
export function getFeaturedDrop(): Drop | null {
  return getActiveDrops().find((d) => d.type === "featured") ?? null;
}

/** Get the current upcoming drop with progress bar (first active "upcoming" type) */
export function getUpcomingDrop(): Drop | null {
  return getActiveDrops().find((d) => d.type === "upcoming") ?? null;
}

/** Get all visible rewards, filtered by date window + active flag, sorted */
export function getActiveRewards(): Reward[] {
  const n = now();
  return rewards
    .filter((r) => r.active && r.startDate <= n && (!r.endDate || r.endDate > n))
    .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99) || b.startDate.localeCompare(a.startDate));
}