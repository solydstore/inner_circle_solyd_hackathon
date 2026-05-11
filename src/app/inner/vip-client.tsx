"use client";

import { useMemo, useState, useEffect, useCallback } from "react";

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

// A unified collectible: either minted (has chain data) or unclaimed
type Collectible = {
  key: string; // unique key for React
  lineItemId: string;
  lineItemName: string;
  variantTitle: string | null;
  sku: string | null;
  orderId: string;
  orderName: string;
  orderDate: string;
  productImage: string | null;
  // Mint state
  status: "unclaimed" | "in_progress" | "minted" | "failed";
  mintData: MintData | null;
  // Chain data (only if minted and found on-chain)
  chainNft: ChainNft | null;
  // Resolved display: animation (video/gif) > image > product image > null
  displayAnimation: string | null;
  displayImage: string | null;
  // Legacy SBT flag (from old minting system)
  isLegacy: boolean;
  legacyData: LegacyNft | null;
};

type DetailTarget = Collectible | null;

// Legacy SBT types (from Heroku Admin API, not Customer Account API)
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
// CONSTANTS
// ============================================

const REQUEST_DELAY = 300;
// All NFTs live on Solana mainnet. Solana Explorer gives the cleanest
// result for both compressed and standard NFTs.
const EXPLORER_BASE = "https://explorer.solana.com/address";
const PLACEHOLDER_IMAGE = "/img/sbt.png";

// ============================================
// UTILS
// ============================================

function formatDate(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function truncateAddress(addr: string, chars = 4): string {
  if (!addr) return "";
  if (addr.length <= chars * 2 + 3) return addr;
  return addr.slice(0, chars) + "..." + addr.slice(-chars);
}

function moneyLabel(m: Money): string {
  if (!m) return "";
  return m.amount + " " + m.currencyCode;
}

function getSolscanUrl(assetId: string): string {
  return EXPLORER_BASE + "/" + assetId;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

// ============================================
// DETAIL MODAL
// ============================================

function DetailModal({
  item,
  onClose,
}: {
  item: Collectible;
  onClose: () => void;
}) {
  const isMinted = item.status === "minted";

  return (
    <div className="modalOverlay" onClick={onClose}>
      <div className="modalContent" onClick={(e) => e.stopPropagation()}>
        <button className="modalClose" onClick={onClose}>
          &times;
        </button>

        <div className="modalImage">
          {item.displayAnimation ? (
            <video
              src={item.displayAnimation}
              poster={item.displayImage || PLACEHOLDER_IMAGE}
              autoPlay
              loop
              muted
              playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
              onError={(e) => {
                (e.target as HTMLVideoElement).style.display = "none";
                const fallback = (e.target as HTMLVideoElement).nextElementSibling as HTMLElement;
                if (fallback) fallback.style.display = "block";
              }}
            />
          ) : null}
          <img
            src={item.displayImage || PLACEHOLDER_IMAGE}
            alt={item.lineItemName}
            style={item.displayAnimation ? { display: "none" } : undefined}
          />
        </div>

        <div className="modalBody">
          <h2 className="modalTitle">{item.lineItemName}</h2>
          {item.variantTitle && (
            <p className="modalVariant">{item.variantTitle}</p>
          )}

          <div className="modalStatus">
            {isMinted && <span className="badge badgeOk">Claimed</span>}
            {item.status === "in_progress" && <span className="badge badgeInfo">Minting...</span>}
            {item.status === "failed" && <span className="badge badgeErr">Failed</span>}
            {item.status === "unclaimed" && <span className="badge">Not Claimed</span>}
            {item.isLegacy && <span className="legacyBadgeSmall">Legacy</span>}
          </div>

          <div className="modalDetails">
            <div className="detailRow">
              <span className="detailLabel">Order</span>
              <span className="detailValue">{item.orderName}</span>
            </div>
            <div className="detailRow">
              <span className="detailLabel">Order Date</span>
              <span className="detailValue">{formatDate(item.orderDate)}</span>
            </div>
            <div className="detailRow">
              <span className="detailLabel">Item</span>
              <span className="detailValue">{item.lineItemName}</span>
            </div>

            {isMinted && item.mintData?.wallet_address && (
              <div className="detailRow">
                <span className="detailLabel">Minted To</span>
                <span className="detailValue mono">
                  {truncateAddress(item.mintData.wallet_address, 8)}
                </span>
              </div>
            )}

            {isMinted && item.mintData?.claimed_at && (
              <div className="detailRow">
                <span className="detailLabel">Mint Date</span>
                <span className="detailValue">
                  {formatDateTime(item.mintData.claimed_at)}
                </span>
              </div>
            )}

            {isMinted && item.mintData?.asset_id && (
              <div className="detailRow">
                <span className="detailLabel">NFT Address</span>
                <span className="detailValue mono">
                  {truncateAddress(item.mintData.asset_id, 8)}
                </span>
              </div>
            )}

            {item.status === "failed" && item.mintData?.last_error && (
              <div className="detailRow">
                <span className="detailLabel">Error</span>
                <span className="detailValue errorText">
                  {item.mintData.last_error}
                </span>
              </div>
            )}
          </div>

          {isMinted && item.mintData?.asset_id && (
            <a
              href={getSolscanUrl(item.mintData.asset_id)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn explorerBtn"
            >
              View on Solscan
              <span className="explorerArrow">&nearr;</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// MINT PROGRESS TRACKER
// ============================================

// ============================================
// MINT STATUS MESSAGES
// ============================================

const MINT_MESSAGES = [
  "Pushing your SBT to the chain...",
  "Convincing the validators you're legit...",
  "Your NFT is doing push-ups before launch...",
  "Compressing pixels into a Merkle tree...",
  "Bribing the Solana gods with SOL...",
  "Making your case truly unbreakable...",
  "Soulbinding in progress. No take-backs.",
  "Teaching your NFT it can never leave you...",
  "Almost there... just one more block confirmation...",
  "Your collectible is loading its backstory...",
  "Signing transactions with maximum swagger...",
  "Proof of drip in progress...",
  "Minting harder than a fresh espresso...",
  "Your SBT is picking its favorite wallet pocket...",
  "Blockchain says: 'new phone case just dropped'...",
  "Finalizing your on-chain flex...",
  "Stitching metadata into the fabric of web3...",
  "Your collectible is stretching before the big reveal...",
  "Solana validators are vibing with your request...",
  "Wrapping your NFT in non-transferable bubble wrap...",
];

const DONE_MESSAGES = [
  "All done! Your SBTs are locked in forever.",
  "Minted and soulbound. They're yours. Period.",
  "Collectibles secured. The chain doesn't lie.",
  "That's a wrap. Your wallet just got heavier.",
];

// ============================================
// MINT PROGRESS TRACKER (animated)
// ============================================

function MintProgressTracker({
  progress,
}: {
  progress: {
    total: number;
    completed: number;
    failed: number;
    items: Array<{
      lineItemId: string;
      name: string;
      status: "waiting" | "in_progress" | "minted" | "failed";
    }>;
  };
}) {
  const done = progress.completed + progress.failed;
  const realPct = progress.total > 0 ? (done / progress.total) * 100 : 0;
  const allDone = done >= progress.total;

  // Fake creeping progress: slowly fills between real checkpoints
  const [fakePct, setFakePct] = useState(0);
  const [messageIndex, setMessageIndex] = useState(() => Math.floor(Math.random() * MINT_MESSAGES.length));
  const [messageFade, setMessageFade] = useState(true);

  // Creep the bar forward slowly while minting
  useEffect(() => {
    if (allDone) {
      setFakePct(100);
      return;
    }

    // Target: real progress + some fake progress toward the next milestone
    // e.g. if 1/4 done (25%), creep from 25% toward ~45% slowly
    const nextMilestone = ((done + 1) / progress.total) * 100;
    const creepTarget = realPct + (nextMilestone - realPct) * 0.7; // creep 70% toward next

    // Jump to real progress immediately when an item completes
    if (realPct > fakePct) {
      setFakePct(realPct);
    }

    const interval = setInterval(() => {
      setFakePct((prev) => {
        if (prev >= creepTarget) return prev;
        // Slow random creep: 0.3-0.8% per tick
        const step = 0.3 + Math.random() * 0.5;
        return Math.min(prev + step, creepTarget);
      });
    }, 800);

    return () => clearInterval(interval);
  }, [realPct, allDone, done, progress.total, fakePct]);

  // Rotate funny messages every 4 seconds
  useEffect(() => {
    if (allDone) return;

    const interval = setInterval(() => {
      setMessageFade(false);
      setTimeout(() => {
        setMessageIndex((prev) => {
          let next = prev;
          // Avoid showing the same message twice in a row
          while (next === prev) {
            next = Math.floor(Math.random() * MINT_MESSAGES.length);
          }
          return next;
        });
        setMessageFade(true);
      }, 300);
    }, 4000);

    return () => clearInterval(interval);
  }, [allDone]);

  const displayPct = Math.round(allDone ? 100 : fakePct);
  const doneMessage = DONE_MESSAGES[Math.floor(Math.random() * DONE_MESSAGES.length)];

  return (
    <div className={allDone ? "progressTracker progressTrackerDone" : "progressTracker"}>
      <div className="progressHeader">
        <div className="progressTitle">
          {allDone ? (
            progress.failed === 0 ? "All done!" : "Minting complete"
          ) : (
            "Minting in progress..."
          )}
        </div>
        <div className="progressCount">
          {progress.completed}/{progress.total} minted
          {progress.failed > 0 && (" / " + progress.failed + " failed")}
        </div>
      </div>

      {/* Animated progress bar */}
      <div className="progressBar">
        <div
          className={allDone ? "progressFill progressFillDone" : "progressFill progressFillActive"}
          style={{ width: displayPct + "%" }}
        />
        {progress.failed > 0 && (
          <div
            className="progressFillFailed"
            style={{ width: Math.round((progress.failed / progress.total) * 100) + "%" }}
          />
        )}
      </div>

      {/* Rotating status message */}
      <div className="progressMessage">
        {allDone ? (
          <span className="progressMessageDone">{doneMessage}</span>
        ) : (
          <span className={messageFade ? "progressMessageText progressMessageIn" : "progressMessageText progressMessageOut"}>
            {MINT_MESSAGES[messageIndex]}
          </span>
        )}
      </div>

      {/* Per-item status */}
      <div className="progressItems">
        {progress.items.map((item, i) => (
          <div className={"progressItem" + (item.status === "minted" ? " progressItemDone" : "")} key={item.lineItemId}>
            <div className="progressItemIcon">
              {item.status === "minted" && <span className="progressDot progressDotOk">&#x2713;</span>}
              {item.status === "in_progress" && <span className="progressDot progressDotActive"><span className="progressDotSpin" /></span>}
              {item.status === "failed" && <span className="progressDot progressDotErr">!</span>}
              {item.status === "waiting" && <span className="progressDot progressDotWait">{i + 1}</span>}
            </div>
            <div className="progressItemName">{item.name}</div>
            <div className="progressItemStatus">
              {item.status === "minted" && <span className="progressStatusOk">Minted</span>}
              {item.status === "in_progress" && <span className="progressStatusActive">Minting...</span>}
              {item.status === "failed" && <span className="progressStatusErr">Failed</span>}
              {item.status === "waiting" && <span className="progressStatusWait">Queued</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================
// NFT CARD (3-column grid item)
// ============================================

function NftCard({
  item,
  isSelected,
  onSelect,
  onDetail,
  onRetry,
  canSelect,
  claimInProgress,
}: {
  item: Collectible;
  isSelected: boolean;
  onSelect: (key: string, checked: boolean) => void;
  onDetail: (item: Collectible) => void;
  onRetry: (orderId: string, lineItemId: string) => void;
  canSelect: boolean;
  claimInProgress: boolean;
}) {
  const isMinted = item.status === "minted";
  const isUnclaimed = item.status === "unclaimed";
  const isFailed = item.status === "failed";
  const isInProgress = item.status === "in_progress";
  const isClaimable = isUnclaimed || isFailed;

  return (
    <div
      className={
        "nftCard" +
        (isMinted ? " nftCardMinted" : "") +
        (isUnclaimed ? " nftCardUnclaimed" : "") +
        (isFailed ? " nftCardFailed" : "") +
        (isInProgress ? " nftCardMinting" : "") +
        (isSelected ? " nftCardSelected" : "") +
        (item.isLegacy ? " nftCardLegacy" : "")
      }
    >
      {/* Selection checkbox */}
      {canSelect && isClaimable && !claimInProgress && (
        <label className="nftCheckbox">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={(e) =>
              onSelect(item.key, (e.target as HTMLInputElement).checked)
            }
          />
          <span className="nftCheckmark" />
        </label>
      )}

      {/* Media: video/gif if available, fallback to image */}
      <div className="nftImageWrap" onClick={() => onDetail(item)}>
        {item.displayAnimation ? (
          <video
            className="nftImage nftVideo"
            src={item.displayAnimation}
            poster={item.displayImage || PLACEHOLDER_IMAGE}
            autoPlay
            loop
            muted
            playsInline
            onError={(e) => {
              // If video fails, hide it and show the poster/fallback img
              (e.target as HTMLVideoElement).style.display = "none";
              const fallback = (e.target as HTMLVideoElement).nextElementSibling as HTMLElement;
              if (fallback) fallback.style.display = "block";
            }}
          />
        ) : null}
        <img
          className="nftImage"
          src={item.displayImage || PLACEHOLDER_IMAGE}
          alt={item.lineItemName}
          loading="lazy"
          style={item.displayAnimation ? { display: "none" } : undefined}
        />

        {/* Status overlay */}
        {isInProgress && (
          <div className="nftOverlay nftOverlayMinting">
            <div className="mintingSpinner" />
            <span>Minting...</span>
          </div>
        )}
        {isFailed && (
          <div className="nftOverlay nftOverlayFailed">
            <span>Failed</span>
          </div>
        )}
        {isUnclaimed && (
          <div className="nftOverlay nftOverlayUnclaimed">
            <span>Not Claimed</span>
          </div>
        )}
        {isMinted && (
          <div className="nftChainBadge" title="Verified on-chain">
            &#x2713;
          </div>
        )}
        {item.isLegacy && (
          <div className="legacyTag">LEGACY</div>
        )}
      </div>

      {/* Info */}
      <div className="nftInfo">
        <div className="nftName">{item.lineItemName}</div>
        <div className="nftMeta">
          <span className="nftOrder">{item.orderName}</span>
          {isMinted && item.mintData?.asset_id && (
            <span className="nftAddr mono">
              {truncateAddress(item.mintData.asset_id, 4)}
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="nftActions">
        <button
          className="nftDetailBtn"
          onClick={() => onDetail(item)}
        >
          Details
        </button>
        {isFailed && !claimInProgress && (
          <button
            className="nftRetryBtn"
            onClick={() => onRetry(item.orderId, item.lineItemId)}
          >
            Retry
          </button>
        )}
        {isMinted && item.mintData?.asset_id && (
          <a
            href={getSolscanUrl(item.mintData.asset_id)}
            target="_blank"
            rel="noopener noreferrer"
            className="nftExplorerBtn"
          >
            Solscan &nearr;
          </a>
        )}
      </div>
    </div>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function VipClient({ customer }: { customer: Customer }) {
  const [tab, setTab] = useState<"collectibles" | "orders" | "account">("collectibles");
  const [filter, setFilter] = useState<"all" | "claimed" | "unclaimed" | "minting">("all");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const initialWallet = customer.wallet?.value ?? "";
  const [wallet] = useState(initialWallet);

  const [notice, setNotice] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Pre-parse SBT statuses from server-fetched mintData (no Heroku call needed)
  const [serverParsedStatuses] = useState<SbtStatuses>(() => {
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

  const [sbtStatuses, setSbtStatuses] = useState<SbtStatuses>(serverParsedStatuses);
  const [loadingStatuses, setLoadingStatuses] = useState(false); // false: server data is already available

  const [chainNfts, setChainNfts] = useState<ChainNft[]>([]);
  const [loadingNfts, setLoadingNfts] = useState(false);

  const [claimInProgress, setClaimInProgress] = useState(false);
  // Track all active SSE claim streams
  const [activeClaimIds, setActiveClaimIds] = useState<string[]>([]);
  // Live mint progress: tracks each item being minted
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

  const [detailTarget, setDetailTarget] = useState<DetailTarget>(null);

  // Legacy state
  const [legacyNfts, setLegacyNfts] = useState<LegacyNft[]>([]);
  const [legacyLoading, setLegacyLoading] = useState(false);

  const orders = customer.orders?.nodes ?? [];

  // ---- Load legacy orders from Heroku (Admin API has note_attributes) ----
  const loadLegacy = useCallback(async () => {
    setLegacyLoading(true);
    try {
      // Step 1: Get legacy orders from Heroku (Admin API)
      const orderRes = await solydCall("/legacy/orders", { customerId: customer.id });
      if (!orderRes?.success || !Array.isArray(orderRes.orders) || orderRes.orders.length === 0) {
        setLegacyLoading(false);
        return;
      }
      const legacyOrders = orderRes.orders as LegacyOrderData[];

      // Step 2: Collect all asset IDs and fetch chain data
      const allAssetIds: string[] = [];
      for (const lo of legacyOrders) {
        if (Array.isArray(lo.assetIds)) {
          for (const id of lo.assetIds) {
            if (typeof id === "string" && id.length > 0) {
              allAssetIds.push(id);
            }
          }
        }
      }

      let chainMap = new Map<string, { name: string; image: string | null; animationUrl: string | null; owner: string | null }>();

      if (allAssetIds.length > 0) {
        try {
          const nftRes = await fetch("/api/solyd/nfts/legacy", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ assetIds: allAssetIds }),
          });
          const nftData = await nftRes.json();
          if (nftData.success && Array.isArray(nftData.nfts)) {
            for (const nft of nftData.nfts) {
              let animUrl = nft.animationUrl || null;
              let imgUrl = nft.image || null;

              // If DAS didn't return animation_url, fetch the json_uri metadata directly
              if (!animUrl && nft.jsonUri) {
                try {
                  const metaRes = await fetch(nft.jsonUri);
                  if (metaRes.ok) {
                    const meta = await metaRes.json();
                    animUrl = meta.animation_url || null;
                    if (!imgUrl && meta.image) imgUrl = meta.image;
                  }
                } catch { /* metadata fetch failed, use DAS data */ }
              }

              chainMap.set(nft.assetId, { name: nft.name, image: imgUrl, animationUrl: animUrl, owner: nft.owner });
            }
          }
        } catch (err) {
        }
      }

      // Step 3: Merge order data with chain data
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
    } catch (err) {
    } finally {
      setLegacyLoading(false);
    }
  }, [customer.id]);

  // ---- Load SBT statuses from Heroku (only for in_progress recovery) ----
  const loadSbtStatuses = useCallback(
    async (onlyOrderIds?: string[]): Promise<SbtStatuses> => {
      const orderList = onlyOrderIds || orders.map((o) => o.id);
      const statuses: SbtStatuses = { ...sbtStatuses };

      // Fetch all orders in parallel (this is only called for recovery
      // with 1-2 in_progress orders, not the full order list)
      const results = await Promise.allSettled(
        orderList.map(async (orderId) => {
          const result = await solydCall("/claim/status", { orderId });
          return { orderId, result };
        })
      );

      for (const r of results) {
        if (r.status === "fulfilled") {
          const { orderId, result } = r.value;
          if (result && result.success && result.metadata) {
            statuses[orderId] = result.metadata as Record<string, MintData>;
          } else {
            statuses[orderId] = statuses[orderId] || {};
          }
        }
      }

      setSbtStatuses(statuses);
      setLoadingStatuses(false);
      return statuses;
    },
    [orders, sbtStatuses]
  );

  // ---- Load on-chain NFTs from Helius (via Vercel route) ----
  // Fetch by asset ID from mint data, NOT by wallet owner.
  // This way NFTs show even if the customer changed their wallet.
  const loadChainNfts = useCallback(async () => {
    // Collect all minted asset IDs from sbt statuses
    const assetIds: string[] = [];
    for (const orderStatuses of Object.values(sbtStatuses)) {
      for (const data of Object.values(orderStatuses)) {
        if (data.mint_status === "minted" && data.asset_id) {
          assetIds.push(data.asset_id);
        }
      }
    }

    if (assetIds.length === 0) return;

    setLoadingNfts(true);
    try {
      const result = await solydCall("/nfts", { assetIds });
      if (result && result.success && Array.isArray(result.nfts)) {
        setChainNfts(result.nfts as ChainNft[]);
      }
    } catch (err) {
    } finally {
      setLoadingNfts(false);
    }
  }, [sbtStatuses]);

  // ---- Initial load ----
  useEffect(() => {
    // SBT statuses are already loaded from server props (mintData metafield).
    // Only call Heroku for orders that have in_progress items (might have
    // completed between server render and client hydration).
    const inProgressOrders: string[] = [];
    const inProgressItems: Array<{ lineItemId: string; name: string; status: "waiting" | "in_progress" | "minted" | "failed" }> = [];

    for (const orderId of Object.keys(serverParsedStatuses)) {
      for (const [lineItemId, data] of Object.entries(serverParsedStatuses[orderId])) {
        if (data.mint_status === "in_progress") {
          if (!inProgressOrders.includes(orderId)) inProgressOrders.push(orderId);
          const order = orders.find((o) => o.id === orderId);
          const li = order?.lineItems?.nodes.find((l) => l.id === lineItemId);
          inProgressItems.push({
            lineItemId,
            name: li?.name || "Item",
            status: "in_progress",
          });
        }
      }
    }

    if (inProgressItems.length > 0) {
      // Some items are still minting. Refresh their status from Heroku
      // and start recovery polling.
      setClaimInProgress(true);
      setMintProgress({
        total: inProgressItems.length,
        completed: 0,
        failed: 0,
        items: inProgressItems,
      });

      // Refresh only the in_progress orders from Heroku (not all orders)
      loadSbtStatuses(inProgressOrders).then(() => {
        startRecoveryPoll(inProgressOrders);
      });
    }

    loadChainNfts();
    loadLegacy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Recovery poll for reload scenario (no claimId, no SSE) ----
  function startRecoveryPoll(orderIds: string[]) {

    const interval = setInterval(async () => {
      try {
        const freshStatuses: SbtStatuses = {};

        // Fetch all in-progress orders in parallel
        const results = await Promise.allSettled(
          orderIds.map(async (orderId) => {
            const result = await solydCall("/claim/status", { orderId });
            return { orderId, result };
          })
        );

        for (const r of results) {
          if (r.status === "fulfilled" && r.value.result?.success && r.value.result.metadata) {
            freshStatuses[r.value.orderId] = r.value.result.metadata as Record<string, MintData>;
          }
        }

        // Update SBT statuses
        setSbtStatuses((prev) => ({ ...prev, ...freshStatuses }));

        // Update progress tracker from fresh data
        setMintProgress((prev) => {
          if (!prev) return prev;
          const newItems = prev.items.map((item) => {
            for (const orderId of orderIds) {
              const data = freshStatuses[orderId]?.[item.lineItemId];
              if (data) {
                return { ...item, status: data.mint_status as "waiting" | "in_progress" | "minted" | "failed" };
              }
            }
            return item;
          });
          const completed = newItems.filter((i) => i.status === "minted").length;
          const failed = newItems.filter((i) => i.status === "failed").length;
          return { ...prev, items: newItems, completed, failed };
        });

        // Check if all done
        let stillInProgress = false;
        for (const orderId of orderIds) {
          const orderData = freshStatuses[orderId];
          if (orderData) {
            for (const data of Object.values(orderData)) {
              if (data.mint_status === "in_progress") {
                stillInProgress = true;
                break;
              }
            }
          }
          if (stillInProgress) break;
        }

        if (!stillInProgress) {
          clearInterval(interval);
          // The mintProgress watcher useEffect will handle the rest
        }
      } catch (err) {
      }
    }, 10000); // 10s interval -- gentle, only for recovery

    // Safety: stop after 5 minutes regardless
    setTimeout(() => {
      clearInterval(interval);
    }, 5 * 60 * 1000);
  }

  // ---- SSE: Listen for real-time mint updates (supports multiple claims) ----
  useEffect(() => {
    if (activeClaimIds.length === 0) return;

    const connections: EventSource[] = [];

    for (const claimId of activeClaimIds) {
      const url = "/api/solyd/claim/events?claimId=" + encodeURIComponent(claimId);
      const eventSource = new EventSource(url);
      connections.push(eventSource);


      eventSource.addEventListener("connected", () => {
      });

      eventSource.addEventListener("mint_update", (e) => {
        try {
          const event = JSON.parse(e.data) as {
            type: string;
            claimId: string;
            orderId: string;
            lineItemId: string;
            sku: string;
            data: MintData;
          };


          // Update SBT statuses
          setSbtStatuses((prev) => {
            const updated = { ...prev };
            if (!updated[event.orderId]) updated[event.orderId] = {};
            updated[event.orderId] = {
              ...updated[event.orderId],
              [event.lineItemId]: {
                ...updated[event.orderId][event.lineItemId],
                ...event.data,
              },
            };
            return updated;
          });

          // Update progress tracker
          setMintProgress((prev) => {
            if (!prev) return prev;
            const newItems = prev.items.map((item) => {
              if (item.lineItemId === event.lineItemId) {
                return { ...item, status: event.data.mint_status as "waiting" | "in_progress" | "minted" | "failed" };
              }
              return item;
            });
            const completed = newItems.filter((i) => i.status === "minted").length;
            const failed = newItems.filter((i) => i.status === "failed").length;
            return { ...prev, items: newItems, completed, failed };
          });
        } catch (err) {
        }
      });

      eventSource.addEventListener("timeout", () => {
      });

      eventSource.onerror = () => {
      };
    }

    return () => {
      for (const es of connections) {
        es.close();
      }
    };
  }, [activeClaimIds]);

  // ---- Watch progress and finalize when all items are done ----
  useEffect(() => {
    if (!mintProgress || mintProgress.total === 0) return;

    const done = mintProgress.completed + mintProgress.failed;
    if (done < mintProgress.total) return;

    // All items resolved
    const timer = setTimeout(async () => {
      setClaimInProgress(false);
      setActiveClaimIds([]);

      await loadChainNfts();

      if (mintProgress.completed > 0 && mintProgress.failed === 0) {
        setNotice({
          kind: "ok",
          msg: mintProgress.completed + " collectible" + (mintProgress.completed > 1 ? "s" : "") + " minted successfully!",
        });
      } else if (mintProgress.completed > 0 && mintProgress.failed > 0) {
        setNotice({
          kind: "ok",
          msg: mintProgress.completed + " minted, " + mintProgress.failed + " failed. You can retry the failed ones.",
        });
      } else {
        setNotice({ kind: "err", msg: "All " + mintProgress.failed + " mints failed. You can retry them." });
      }

      // Clear progress after a short display
      setTimeout(() => setMintProgress(null), 5000);
    }, 500);

    return () => clearTimeout(timer);
  }, [mintProgress, loadChainNfts]);

  // ---- Build unified collectibles list ----
  const collectibles = useMemo((): Collectible[] => {
    // Index chain NFTs by asset ID for fast lookup
    const chainIndex = new Map<string, ChainNft>();
    for (const nft of chainNfts) {
      chainIndex.set(nft.assetId, nft);
    }

    const items: Collectible[] = [];

    for (const order of orders) {
      const orderSbtStatus = sbtStatuses[order.id] || {};

      // Build a lookup that matches by numeric ID suffix.
      // Admin API uses "gid://shopify/LineItem/123", Customer Account API
      // may use a different GID format, but the numeric part is the same.
      const statusByNumericId = new Map<string, MintData>();
      for (const [key, data] of Object.entries(orderSbtStatus)) {
        const numericId = key.split("/").pop() || key;
        statusByNumericId.set(numericId, data);
      }

      for (const lineItem of order.lineItems?.nodes || []) {
        // Try exact match first, then numeric suffix match
        const lineItemNumericId = lineItem.id.split("/").pop() || lineItem.id;
        const mintData = orderSbtStatus[lineItem.id] || statusByNumericId.get(lineItemNumericId) || null;
        const status = mintData?.mint_status || "unclaimed";
        const assetId = mintData?.asset_id || null;

        // Match to chain NFT
        const chainNft = assetId ? chainIndex.get(assetId) || null : null;

        // Resolve display media: animation (video/gif) > image > product image
        const displayAnimation = chainNft?.animationUrl || null;
        let displayImage: string | null = null;
        if (chainNft?.image) {
          displayImage = chainNft.image;
        } else if (lineItem.image?.url) {
          displayImage = lineItem.image.url;
        }

        items.push({
          key: order.id + "||" + lineItem.id,
          lineItemId: lineItem.id,
          lineItemName: lineItem.name,
          variantTitle: lineItem.variantTitle,
          sku: lineItem.sku,
          orderId: order.id,
          orderName: order.name,
          orderDate: order.processedAt,
          productImage: lineItem.image?.url || null,
          status: status as Collectible["status"],
          mintData,
          chainNft,
          displayAnimation,
          displayImage,
          isLegacy: false,
          legacyData: null,
        });
      }
    }

    // Append legacy NFTs as minted collectibles
    for (const nft of legacyNfts) {
      // Legacy NFTs might also appear in chainNfts (fetched by getAssetsByOwner)
      // Use that data for better image/animation resolution
      const chainData = chainIndex.get(nft.assetId) || null;

      items.push({
        key: "legacy||" + nft.assetId,
        lineItemId: nft.assetId,
        lineItemName: nft.name,
        variantTitle: null,
        sku: null,
        orderId: "",
        orderName: nft.orderName,
        orderDate: nft.orderDate,
        productImage: nft.image,
        status: "minted",
        mintData: {
          mint_status: "minted",
          asset_id: nft.assetId,
          wallet_address: nft.customerWallet,
        },
        chainNft: chainData,
        displayAnimation: chainData?.animationUrl || nft.animationUrl,
        displayImage: chainData?.image || nft.image,
        isLegacy: true,
        legacyData: nft,
      });
    }

    // Sort: minted (new) first, then legacy minted, then in_progress, then unclaimed, then failed
    const statusOrder: Record<string, number> = {
      minted: 0,
      in_progress: 2,
      unclaimed: 3,
      failed: 4,
    };
    items.sort((a, b) => {
      const aOrder = (a.isLegacy ? 1 : 0) + (statusOrder[a.status] ?? 5);
      const bOrder = (b.isLegacy ? 1 : 0) + (statusOrder[b.status] ?? 5);
      return aOrder - bOrder;
    });

    return items;
  }, [orders, sbtStatuses, chainNfts, legacyNfts]);

  // ---- Stats ----
  const stats = useMemo(() => {
    return {
      total: collectibles.length,
      minted: collectibles.filter((c) => c.status === "minted").length,
      minting: collectibles.filter((c) => c.status === "in_progress").length,
      unclaimed: collectibles.filter((c) => c.status === "unclaimed").length,
      failed: collectibles.filter((c) => c.status === "failed").length,
    };
  }, [collectibles]);

  const claimableCount = stats.unclaimed + stats.failed;

  // ---- Filtered list ----
  const filteredCollectibles = useMemo(() => {
    switch (filter) {
      case "claimed":
        return collectibles.filter((c) => c.status === "minted");
      case "unclaimed":
        return collectibles.filter((c) => c.status === "unclaimed" || c.status === "failed");
      case "minting":
        return collectibles.filter((c) => c.status === "in_progress");
      default:
        return collectibles;
    }
  }, [collectibles, filter]);

  // ---- Selection ----
  const selectedItems = useMemo(() => {
    return Object.keys(selected)
      .filter((k) => selected[k])
      .map((k) => {
        const parts = k.split("||");
        return { orderId: parts[0], lineItemId: parts[1] };
      });
  }, [selected]);

  function selectAllClaimable() {
    const claimable: Record<string, boolean> = {};
    for (const item of collectibles) {
      if (item.status === "unclaimed" || item.status === "failed") {
        claimable[item.key] = true;
      }
    }
    setSelected(claimable);
  }

  function clearSelection() {
    setSelected({});
  }

  function handleSelect(key: string, checked: boolean) {
    setSelected((prev) => ({ ...prev, [key]: checked }));
  }

  // ---- Claim ----
  async function claimSelected() {
    try {
      setNotice(null);

      if (!wallet.trim()) {
        setNotice({ kind: "err", msg: "Connect your wallet before claiming." });
        return;
      }
      if (!selectedItems.length) {
        setNotice({ kind: "err", msg: "Select at least one item to claim." });
        return;
      }

      setClaimInProgress(true);

      const byOrder: Record<string, string[]> = {};
      for (const item of selectedItems) {
        if (!byOrder[item.orderId]) byOrder[item.orderId] = [];
        byOrder[item.orderId].push(item.lineItemId);
      }

      let successCount = 0;
      const claimIds: string[] = [];
      const progressItems: Array<{ lineItemId: string; name: string; status: "waiting" | "in_progress" | "minted" | "failed" }> = [];
      const orderEntries = Object.entries(byOrder);

      // Build progress item list from selected collectibles
      for (const [orderId, lineItemIds] of orderEntries) {
        for (const liId of lineItemIds) {
          const collectible = collectibles.find((c) => c.orderId === orderId && c.lineItemId === liId);
          progressItems.push({
            lineItemId: liId,
            name: collectible?.lineItemName || "Item",
            status: "waiting",
          });
        }
      }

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
        setSelected({});

        // Initialize live progress tracker
        setMintProgress({
          total: successCount,
          completed: 0,
          failed: 0,
          items: progressItems.slice(0, successCount),
        });

        // Update local state to show in_progress immediately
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

        // Open SSE streams for ALL claims
        if (claimIds.length > 0) {
          setActiveClaimIds(claimIds);
        }
      } else {
        setNotice({ kind: "err", msg: "Failed to start minting." });
        setClaimInProgress(false);
      }
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : "Claim failed.";
      setNotice({ kind: "err", msg: errorMsg });
      setClaimInProgress(false);
    }
  }

  async function handleRetry(orderId: string, lineItemId: string) {
    if (!wallet.trim()) {
      setNotice({ kind: "err", msg: "Connect your wallet before retrying." });
      return;
    }
    setClaimInProgress(true);
    try {
      const result = await solydCall("/claim/retry", {
        customerId: customer.id,
        orderId,
        lineItemId,
        walletAddress: wallet.trim(),
      });
      if (result && result.success) {
        // Update local state immediately
        setSbtStatuses((prev) => {
          const updated = { ...prev };
          if (!updated[orderId]) updated[orderId] = {};
          updated[orderId][lineItemId] = {
            ...updated[orderId][lineItemId],
            mint_status: "in_progress",
            wallet_address: wallet.trim(),
          };
          return updated;
        });

        // Find item name for progress
        const collectible = collectibles.find((c) => c.orderId === orderId && c.lineItemId === lineItemId);
        setMintProgress({
          total: 1,
          completed: 0,
          failed: 0,
          items: [{ lineItemId, name: collectible?.lineItemName || "Item", status: "in_progress" }],
        });

        const claimId = result.claimId as string | undefined;
        if (claimId) {
          setActiveClaimIds([claimId]);
        }
      } else {
        setNotice({ kind: "err", msg: (result?.error as string) || "Retry failed." });
        setClaimInProgress(false);
      }
    } catch (e) {
      setNotice({ kind: "err", msg: e instanceof Error ? e.message : "Retry failed." });
      setClaimInProgress(false);
    }
  }

  // ---- Derived display values ----
  const displayName =
    customer.displayName ||
    [customer.firstName, customer.lastName].filter(Boolean).join(" ") ||
    "VIP Member";
  const email = customer.emailAddress?.emailAddress ?? "Unknown";
  const walletConnectUrl = "/wallet?customer_id=" + encodeURIComponent(customer.id) + "&return=/inner";

  // Server data is pre-parsed so statuses are available immediately.
  // Chain NFTs (images) load in the background and merge into the grid.
  // Only show full-page spinner if we have zero data to show.
  const hasAnyData = Object.keys(sbtStatuses).length > 0 || (customer.orders?.nodes ?? []).length > 0;
  const isLoading = !hasAnyData && (loadingStatuses || loadingNfts);

  // ---- Loading state ----
  if (isLoading) {
    return (
      <div className="vipRoot">
        <style>{css}</style>
        <div className="vipLoading">
          <div className="vipLoadingSpinner" />
          <p>Loading your collectibles...</p>
        </div>
      </div>
    );
  }

  // ---- Render ----
  return (
    <div className="vipRoot">
      <style>{css}</style>

      {/* Detail Modal */}
      {detailTarget && (
        <DetailModal item={detailTarget} onClose={() => setDetailTarget(null)} />
      )}

      {/* Header */}
      <header className="vipTop">
        <div className="vipBrand">
          <div className="vipLogo" />
          <div>
            <div className="vipTitle">SOLYD VIP</div>
            <div className="vipSub">Private customer portal</div>
          </div>
        </div>
        <form action="/api/auth/shopify/logout" method="post">
          <button className="btn btnGhost" type="submit">
            Log out
          </button>
        </form>
      </header>

      {/* Profile card */}
      <section className="vipHero">
        <div className="vipCard vipProfile">
          <div className="vipProfileLeft">
            <div className="avatarWrap">
              {customer.imageUrl ? (
                <img className="avatar" src={customer.imageUrl} alt={displayName} />
              ) : (
                <div className="avatar avatarFallback">{displayName.slice(0, 1).toUpperCase()}</div>
              )}
            </div>
            <div className="vipProfileText">
              <div className="vipName">{displayName}</div>
              <div className="vipMeta">
                <span className="chip">Signed in</span>
                <span className="dot" />
                <span className="muted">{email}</span>
              </div>
            </div>
          </div>
          <div className="vipProfileRight">
            <div className="miniStat">
              <div className="miniLabel">On Chain</div>
              <div className="miniValue">{stats.minted}</div>
            </div>
            <div className="miniStat">
              <div className="miniLabel">Available</div>
              <div className="miniValue">{claimableCount}</div>
            </div>
            <div className="miniStat">
              <div className="miniLabel">Wallet</div>
              <div className="miniValue">{wallet ? truncateAddress(wallet, 4) : "Not set"}</div>
            </div>
          </div>
        </div>

        {notice && (
          <div className={notice.kind === "ok" ? "vipNotice ok" : "vipNotice err"}>{notice.msg}</div>
        )}

        {/* Live mint progress tracker */}
        {mintProgress && (
          <MintProgressTracker progress={mintProgress} />
        )}
      </section>

      {/* Tabs */}
      <nav className="vipTabs">
        <button className={tab === "collectibles" ? "tab active" : "tab"} onClick={() => setTab("collectibles")}>
          Collectibles ({stats.total})
        </button>
        <button className={tab === "orders" ? "tab active" : "tab"} onClick={() => setTab("orders")}>
          Orders ({orders.length})
        </button>
        <button className={tab === "account" ? "tab active" : "tab"} onClick={() => setTab("account")}>
          Account
        </button>
      </nav>

      {/* ================================================ */}
      {/* COLLECTIBLES TAB - NEW NFT GRID                  */}
      {/* ================================================ */}
      {tab === "collectibles" && (
        <section className="vipCard">
          {/* Header bar with filters and claim button */}
          <div className="headerRow">
            <div>
              <h2 className="h2">Your Collectibles</h2>
              <p className="muted">
                {stats.minted > 0 && stats.minted + " on-chain"}
                {stats.minted > 0 && claimableCount > 0 && " / "}
                {claimableCount > 0 && claimableCount + " available to claim"}
                {stats.minted === 0 && claimableCount === 0 && "No collectibles yet"}
              </p>
            </div>
            <div className="controls">
              <div className="seg">
                <button className={filter === "all" ? "segOn" : "segOff"} onClick={() => setFilter("all")}>
                  All ({stats.total})
                </button>
                <button className={filter === "claimed" ? "segOn" : "segOff"} onClick={() => setFilter("claimed")}>
                  On Chain ({stats.minted})
                </button>
                <button className={filter === "unclaimed" ? "segOn" : "segOff"} onClick={() => setFilter("unclaimed")}>
                  Available ({claimableCount})
                </button>
                {stats.minting > 0 && (
                  <button className={filter === "minting" ? "segOn" : "segOff"} onClick={() => setFilter("minting")}>
                    Minting ({stats.minting})
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* No wallet warning */}
          {!wallet && claimableCount > 0 && (
            <div className="noWalletWarning">
              <span>Connect your wallet to claim collectibles</span>
              <a href={walletConnectUrl} className="btn connectWalletBtnSmall">
                Connect Wallet
              </a>
            </div>
          )}

          {/* Selection bar */}
          {claimableCount > 0 && wallet && (
            <div className="selectionControls">
              <div className="selectionLeft">
                {selectedItems.length > 0 ? (
                  <span>{selectedItems.length + " selected"}</span>
                ) : (
                  <span className="muted">{claimableCount + " available to claim"}</span>
                )}
                {selectedItems.length < claimableCount && (
                  <button className="btnLink" onClick={selectAllClaimable}>Select All</button>
                )}
                {selectedItems.length > 0 && (
                  <button className="btnLink" onClick={clearSelection}>Clear</button>
                )}
              </div>
              <button
                className="btn claimBtn"
                onClick={claimSelected}
                disabled={!selectedItems.length || claimInProgress}
              >
                {claimInProgress
                  ? "Minting..."
                  : "Claim Selected (" + selectedItems.length + ")"}
              </button>
            </div>
          )}

          {/* === NFT GRID === */}
          <div className="nftGrid">
            {filteredCollectibles.length === 0 ? (
              <div className="empty">No collectibles match this filter.</div>
            ) : (
              filteredCollectibles.map((item) => (
                <NftCard
                  key={item.key}
                  item={item}
                  isSelected={!!selected[item.key]}
                  onSelect={handleSelect}
                  onDetail={setDetailTarget}
                  onRetry={handleRetry}
                  canSelect={!!wallet}
                  claimInProgress={claimInProgress}
                />
              ))
            )}
          </div>
        </section>
      )}

      {/* ================================================ */}
      {/* ORDERS TAB (mostly unchanged)                    */}
      {/* ================================================ */}
      {tab === "orders" && (
        <section className="vipCard">
          <div className="headerRow">
            <div>
              <h2 className="h2">Order History</h2>
              <p className="muted">Browse your recent purchases.</p>
            </div>
          </div>
          <div className="list">
            {orders.length === 0 ? (
              <div className="empty">No orders yet.</div>
            ) : (
              orders.map((o) => {
                const isExpanded = !!expanded[o.id];
                const lineItems = o.lineItems?.nodes ?? [];
                const orderSbtStatus = sbtStatuses[o.id] || {};

                return (
                  <div className="order" key={o.id}>
                    <div className="orderTop">
                      <div className="orderLeft">
                        <div>
                          <div className="orderTitle">{o.name}</div>
                          <div className="orderMeta">
                            <span className="muted">{formatDate(o.processedAt)}</span>
                            {o.totalPrice && <span className="muted"> / {moneyLabel(o.totalPrice)}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="orderRight">
                        <button
                          className="btn btnGhost"
                          onClick={() => setExpanded((p) => ({ ...p, [o.id]: !p[o.id] }))}
                        >
                          {isExpanded ? "Hide" : "Details"}
                        </button>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="orderBody">
                        <div className="items">
                          {lineItems.map((li) => {
                            const mintData = orderSbtStatus[li.id];
                            const itemStatus = mintData?.mint_status || "unclaimed";
                            let badgeClass = "badge";
                            let badgeText = "Available";
                            if (itemStatus === "minted") { badgeClass = "badge badgeOk"; badgeText = "Claimed"; }
                            else if (itemStatus === "in_progress") { badgeClass = "badge badgeInfo"; badgeText = "Minting..."; }
                            else if (itemStatus === "failed") { badgeClass = "badge badgeErr"; badgeText = "Failed"; }

                            return (
                              <div className="item" key={li.id}>
                                <div className="thumbWrap">
                                  {li.image?.url ? (
                                    <img className="thumb" src={li.image.url} alt={li.image.altText ?? li.name} />
                                  ) : (
                                    <div className="thumb thumbFallback" />
                                  )}
                                </div>
                                <div className="itemMain">
                                  <div className="itemTitle">{li.name}</div>
                                  <div className="itemMeta">
                                    <span className="muted">Qty {li.quantity}</span>
                                    {li.variantTitle && <span className="muted"> / {li.variantTitle}</span>}
                                  </div>
                                </div>
                                <span className={badgeClass}>{badgeText}</span>
                                <div className="itemPrice muted">{moneyLabel(li.totalPrice)}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ================================================ */}
      {/* ACCOUNT TAB (unchanged)                          */}
      {/* ================================================ */}
      {tab === "account" && (
        <section className="vipGrid">
          <div className="vipCard">
            <h2 className="h2">Wallet</h2>
            <p className="muted">Connect your Solana wallet to claim collectibles.</p>
            {wallet ? (
              <div className="walletConnected">
                <div className="walletDisplay">
                  <span className="walletLabel">Connected Wallet</span>
                  <span className="walletAddr">{truncateAddress(wallet, 6)}</span>
                </div>
                <a href={walletConnectUrl} className="btn btnGhost">Change Wallet</a>
              </div>
            ) : (
              <div className="walletNotConnected">
                <p className="connectPrompt">No wallet connected yet.</p>
                <a href={walletConnectUrl} className="btn connectWalletBtn">Connect Wallet</a>
              </div>
            )}
          </div>
          <div className="vipCard">
            <h2 className="h2">Contact</h2>
            <div className="kv"><div className="k">Email</div><div className="v">{email}</div></div>
            <div className="kv"><div className="k">Phone</div><div className="v">{customer.phoneNumber?.phoneNumber ?? "Not provided"}</div></div>
            <div className="kv">
              <div className="k">Location</div>
              <div className="v">
                {customer.defaultAddress?.city
                  ? customer.defaultAddress.city + ", " + (customer.defaultAddress.zoneCode ?? "") + " " + (customer.defaultAddress.territoryCode ?? "")
                  : "Not provided"}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

// ============================================
// STYLES
// ============================================

const css = `
:root {
  color-scheme: dark;
}
* { box-sizing: border-box; }

.vipRoot {
  min-height: 100vh;
  background: radial-gradient(1200px 700px at 20% 10%, rgba(120,119,198,.25), transparent 60%),
              radial-gradient(900px 600px at 80% 0%, rgba(56,189,248,.18), transparent 55%),
              #070A0F;
  color: rgba(255,255,255,.92);
  padding: 20px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, sans-serif;
}

/* Loading */
.vipLoading {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  min-height: 60vh; gap: 16px;
}
.vipLoadingSpinner {
  width: 40px; height: 40px;
  border: 3px solid rgba(255,255,255,.1);
  border-top-color: rgba(56,189,248,.8);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Header */
.vipTop {
  max-width: 1080px; margin: 0 auto;
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 6px;
}
.vipBrand { display: flex; align-items: center; gap: 12px; }
.vipLogo {
  width: 38px; height: 38px; border-radius: 12px;
  background: linear-gradient(135deg, rgba(56,189,248,.9), rgba(167,139,250,.85));
  box-shadow: 0 10px 30px rgba(56,189,248,.15);
}
.vipTitle { font-weight: 700; letter-spacing: .06em; font-size: 12px; opacity: .95; }
.vipSub { font-size: 12px; opacity: .6; }

/* Profile */
.vipHero { max-width: 1080px; margin: 0 auto; padding: 8px 0 12px; }
.vipCard {
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(255,255,255,.08);
  border-radius: 18px;
  box-shadow: 0 20px 60px rgba(0,0,0,.35);
  padding: 16px;
  backdrop-filter: blur(10px);
  max-width: 1080px;
  margin: 0 auto 14px;
}
.vipProfile { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.vipProfileLeft { display: flex; align-items: center; gap: 14px; }
.vipProfileRight { display: flex; gap: 12px; flex-wrap: wrap; }
.avatarWrap { width: 48px; height: 48px; }
.avatar {
  width: 48px; height: 48px; border-radius: 14px;
  object-fit: cover; border: 1px solid rgba(255,255,255,.12);
}
.avatarFallback {
  width: 48px; height: 48px; border-radius: 14px;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255,255,255,.06); font-weight: 700;
  border: 1px solid rgba(255,255,255,.12);
}
.vipName { font-size: 18px; font-weight: 650; letter-spacing: .01em; }
.vipMeta { display: flex; align-items: center; gap: 10px; margin-top: 3px; }
.chip {
  font-size: 12px; padding: 4px 10px; border-radius: 999px;
  background: rgba(56,189,248,.12); border: 1px solid rgba(56,189,248,.22);
}
.dot { width: 4px; height: 4px; border-radius: 99px; background: rgba(255,255,255,.25); }
.muted { opacity: .7; }
.mono { font-family: "SF Mono", "Fira Code", "Consolas", monospace; font-size: 12px; }
.miniStat {
  min-width: 90px; padding: 10px 12px; border-radius: 14px;
  background: rgba(0,0,0,.22); border: 1px solid rgba(255,255,255,.06);
}
.miniLabel { font-size: 12px; opacity: .65; }
.miniValue { font-size: 13px; font-weight: 650; margin-top: 2px; }

.vipNotice {
  margin-top: 12px; padding: 12px 14px; border-radius: 14px;
  border: 1px solid rgba(255,255,255,.10); background: rgba(255,255,255,.04);
}
.vipNotice.ok { border-color: rgba(34,197,94,.25); background: rgba(34,197,94,.08); }
.vipNotice.err { border-color: rgba(239,68,68,.25); background: rgba(239,68,68,.08); }

/* Tabs */
.vipTabs {
  max-width: 1080px; margin: 10px auto 14px;
  display: flex; gap: 10px;
}
.tab {
  flex: 1; padding: 12px 14px; border-radius: 14px;
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.08);
  color: rgba(255,255,255,.9); cursor: pointer; font-weight: 600;
}
.tab.active {
  background: rgba(56,189,248,.10); border-color: rgba(56,189,248,.22);
}

/* Shared layout */
.headerRow {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 14px; flex-wrap: wrap; margin-bottom: 12px;
}
.controls { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.seg {
  display: flex; border: 1px solid rgba(255,255,255,.10);
  border-radius: 14px; overflow: hidden; background: rgba(0,0,0,.18);
}
.segOn, .segOff {
  padding: 10px 12px; cursor: pointer; border: none;
  color: rgba(255,255,255,.9); background: transparent;
  font-weight: 700; font-size: 12px;
}
.segOn { background: rgba(56,189,248,.12); }

/* Selection bar */
.selectionControls {
  display: flex; align-items: center; justify-content: space-between;
  gap: 14px; margin-bottom: 14px; padding: 10px 14px;
  background: rgba(0,0,0,.15); border-radius: 12px;
}
.selectionLeft { display: flex; align-items: center; gap: 12px; font-size: 13px; }
.btnLink {
  background: none; border: none;
  color: rgba(56,189,248,.9); cursor: pointer;
  font-weight: 600; text-decoration: underline; font-size: 13px;
}
.claimBtn {
  background: linear-gradient(135deg, rgba(56,189,248,.85), rgba(139,92,246,.85)) !important;
  border-color: transparent !important;
  padding: 10px 20px !important;
}

/* No wallet warning */
.noWalletWarning {
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; margin-bottom: 14px; padding: 14px 16px;
  background: rgba(245,158,11,.08); border: 1px solid rgba(245,158,11,.2);
  border-radius: 14px; color: rgba(245,158,11,.9); font-size: 14px;
}
.connectWalletBtnSmall {
  padding: 10px 16px; font-size: 13px;
  background: linear-gradient(135deg, rgba(139,92,246,.9), rgba(109,40,217,.9));
  border-color: transparent; white-space: nowrap;
}

/* ==================================== */
/* NFT GRID - 3 columns                */
/* ==================================== */
.nftGrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
@media (max-width: 820px) {
  .nftGrid { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 520px) {
  .nftGrid { grid-template-columns: 1fr; }
}

.nftCard {
  position: relative;
  border-radius: 16px;
  background: rgba(255,255,255,.03);
  border: 1px solid rgba(255,255,255,.07);
  overflow: hidden;
  transition: border-color .2s, box-shadow .2s, transform .15s;
}
.nftCard:hover {
  border-color: rgba(255,255,255,.14);
  box-shadow: 0 8px 32px rgba(0,0,0,.4);
  transform: translateY(-2px);
}
.nftCardMinted { border-color: rgba(34,197,94,.15); }
.nftCardMinted:hover { border-color: rgba(34,197,94,.3); }
.nftCardUnclaimed { border-color: rgba(255,255,255,.05); }
.nftCardFailed { border-color: rgba(239,68,68,.2); }
.nftCardMinting { border-color: rgba(56,189,248,.2); }
.nftCardSelected {
  border-color: rgba(56,189,248,.5) !important;
  box-shadow: 0 0 0 2px rgba(56,189,248,.2), 0 8px 32px rgba(0,0,0,.3) !important;
}

/* Checkbox */
.nftCheckbox {
  position: absolute; top: 10px; left: 10px; z-index: 3;
  width: 22px; height: 22px; cursor: pointer;
}
.nftCheckbox input { display: none; }
.nftCheckmark {
  display: block; width: 22px; height: 22px;
  border-radius: 6px; border: 2px solid rgba(255,255,255,.3);
  background: rgba(0,0,0,.5); backdrop-filter: blur(4px);
  transition: all .15s;
}
.nftCheckbox input:checked + .nftCheckmark {
  background: rgba(56,189,248,.9);
  border-color: rgba(56,189,248,1);
}
.nftCheckbox input:checked + .nftCheckmark::after {
  content: "\\2713"; display: flex; align-items: center; justify-content: center;
  width: 100%; height: 100%; color: white; font-size: 13px; font-weight: 700;
}

/* Image area */
.nftImageWrap {
  position: relative; width: 100%; aspect-ratio: 1 / 1;
  background: #0d1117; cursor: pointer; overflow: hidden;
}
.nftImage {
  width: 100%; height: 100%; object-fit: cover;
  transition: transform .3s, opacity .3s;
  animation: mediaFadeIn .4s ease-out;
}
.nftVideo { object-fit: cover; }
@keyframes mediaFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
.nftCard:hover .nftImage { transform: scale(1.04); }

/* Chain verified badge */
.nftChainBadge {
  position: absolute; top: 10px; right: 10px;
  width: 26px; height: 26px; border-radius: 50%;
  background: rgba(34,197,94,.9);
  color: white; font-size: 14px; font-weight: 700;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 2px 8px rgba(34,197,94,.4);
}

/* Overlays for unclaimed/minting/failed */
.nftOverlay {
  position: absolute; inset: 0;
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 8px; font-size: 13px; font-weight: 700;
  letter-spacing: .03em;
}
.nftOverlayUnclaimed {
  background: rgba(0,0,0,.55);
  color: rgba(255,255,255,.5);
}
.nftOverlayMinting {
  background: rgba(0,0,0,.6);
  color: rgba(56,189,248,.9);
}
.nftOverlayFailed {
  background: rgba(0,0,0,.6);
  color: rgba(239,68,68,.9);
}

.mintingSpinner {
  width: 24px; height: 24px;
  border: 2px solid rgba(56,189,248,.2);
  border-top-color: rgba(56,189,248,.9);
  border-radius: 50%;
  animation: spin .8s linear infinite;
}

/* Card info */
.nftInfo { padding: 10px 12px 4px; }
.nftName {
  font-weight: 700; font-size: 13px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.nftMeta {
  display: flex; align-items: center; gap: 8px;
  margin-top: 3px; font-size: 11px;
}
.nftOrder { opacity: .5; }
.nftAddr { opacity: .6; color: rgba(139,92,246,.9); }

/* Card actions */
.nftActions {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 12px 10px;
}
.nftDetailBtn, .nftRetryBtn, .nftExplorerBtn {
  padding: 5px 10px; border-radius: 8px;
  font-size: 11px; font-weight: 700; cursor: pointer;
  border: 1px solid rgba(255,255,255,.1);
  background: rgba(255,255,255,.05);
  color: rgba(255,255,255,.8);
  text-decoration: none;
  transition: background .15s;
}
.nftDetailBtn:hover, .nftRetryBtn:hover, .nftExplorerBtn:hover {
  background: rgba(255,255,255,.1);
}
.nftRetryBtn {
  border-color: rgba(239,68,68,.25);
  color: rgba(239,68,68,.9);
}
.nftExplorerBtn {
  border-color: rgba(56,189,248,.2);
  color: rgba(56,189,248,.9);
  margin-left: auto;
}

/* ==================================== */
/* DETAIL MODAL                         */
/* ==================================== */
.modalOverlay {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0,0,0,.75);
  backdrop-filter: blur(6px);
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
  animation: fadeIn .15s;
}
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

.modalContent {
  background: #0f1520;
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 20px;
  max-width: 440px; width: 100%;
  max-height: 90vh; overflow-y: auto;
  box-shadow: 0 40px 100px rgba(0,0,0,.6);
  animation: slideUp .2s;
}
@keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

.modalClose {
  position: absolute; top: 16px; right: 16px;
  width: 32px; height: 32px; border-radius: 50%;
  background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.1);
  color: rgba(255,255,255,.7); font-size: 20px;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; z-index: 2;
  position: sticky; float: right; margin: 12px 12px 0 0;
}
.modalClose:hover { background: rgba(255,255,255,.15); }

.modalImage {
  width: 100%; aspect-ratio: 1 / 1;
  background: #0a0e15; overflow: hidden;
  border-radius: 20px 20px 0 0;
}
.modalImage img {
  width: 100%; height: 100%; object-fit: cover;
}

.modalBody { padding: 20px; }
.modalTitle { font-size: 20px; font-weight: 750; margin: 0 0 4px; }
.modalVariant { font-size: 13px; opacity: .5; margin: 0 0 12px; }
.modalStatus { margin-bottom: 16px; }

.modalDetails {
  display: flex; flex-direction: column; gap: 0;
  margin-bottom: 16px;
}
.detailRow {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid rgba(255,255,255,.06);
}
.detailRow:last-child { border-bottom: none; }
.detailLabel { font-size: 12px; opacity: .5; }
.detailValue { font-size: 13px; font-weight: 600; text-align: right; }
.errorText { color: rgba(239,68,68,.8); font-size: 12px; max-width: 200px; }

.explorerBtn {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  width: 100%; padding: 14px;
  background: rgba(56,189,248,.08) !important;
  border-color: rgba(56,189,248,.2) !important;
  color: rgba(56,189,248,1) !important;
  font-weight: 700; text-decoration: none;
}
.explorerArrow { font-size: 16px; }

/* ==================================== */
/* ORDERS TAB                           */
/* ==================================== */
.list { display: flex; flex-direction: column; gap: 10px; }
.order {
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,.08);
  background: rgba(0,0,0,.18); overflow: hidden;
}
.orderTop {
  padding: 12px; display: flex; align-items: center;
  justify-content: space-between; gap: 12px;
}
.orderLeft { display: flex; align-items: center; gap: 10px; min-width: 0; }
.orderRight { display: flex; gap: 10px; align-items: center; }
.orderTitle { font-weight: 800; letter-spacing: .01em; }
.orderMeta { display: flex; align-items: center; gap: 10px; margin-top: 2px; font-size: 12px; }
.orderBody { border-top: 1px solid rgba(255,255,255,.06); padding: 12px; }
.items { display: flex; flex-direction: column; gap: 10px; }
.item {
  display: flex; align-items: center; gap: 12px;
  padding: 10px; border-radius: 14px;
  background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.06);
}
.thumbWrap { width: 46px; height: 46px; flex-shrink: 0; }
.thumb {
  width: 46px; height: 46px; border-radius: 12px;
  object-fit: cover; border: 1px solid rgba(255,255,255,.10);
}
.thumbFallback {
  width: 46px; height: 46px; border-radius: 12px;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.10);
}
.itemMain { flex: 1; min-width: 0; }
.itemTitle { font-weight: 750; }
.itemMeta { display: flex; gap: 10px; margin-top: 3px; font-size: 12px; flex-wrap: wrap; }
.itemPrice { font-weight: 800; }

/* Badges */
.badge {
  font-size: 12px; padding: 6px 10px; border-radius: 999px;
  border: 1px solid rgba(255,255,255,.10); background: rgba(255,255,255,.06);
  font-weight: 800; white-space: nowrap;
}
.badgeOk { border-color: rgba(34,197,94,.25); background: rgba(34,197,94,.10); color: rgba(34,197,94,1); }
.badgeInfo { border-color: rgba(56,189,248,.25); background: rgba(56,189,248,.10); color: rgba(56,189,248,1); }
.badgeErr { border-color: rgba(239,68,68,.25); background: rgba(239,68,68,.10); color: rgba(239,68,68,1); }

/* Buttons */
.btn {
  padding: 12px 14px; border-radius: 14px;
  border: 1px solid rgba(255,255,255,.12);
  background: rgba(255,255,255,.08);
  color: rgba(255,255,255,.95);
  font-weight: 700; cursor: pointer;
  text-decoration: none; display: inline-block; text-align: center;
}
.btn:disabled { opacity: .55; cursor: not-allowed; }
.btnGhost { background: rgba(0,0,0,.18); border-color: rgba(255,255,255,.10); }
.checkbox { width: 18px; height: 18px; accent-color: #38bdf8; cursor: pointer; }
.empty { padding: 14px; opacity: .7; grid-column: 1 / -1; text-align: center; }

/* Account tab */
.vipGrid {
  max-width: 1080px; margin: 0 auto;
  display: grid; grid-template-columns: 1fr; gap: 14px;
}
@media (min-width: 920px) { .vipGrid { grid-template-columns: 1.1fr .9fr; } }
.h2 { margin: 0 0 6px; font-size: 16px; font-weight: 700; }
.kv { display: grid; grid-template-columns: 110px 1fr; gap: 10px; padding: 8px 0; border-top: 1px solid rgba(255,255,255,.06); }
.kv:first-of-type { border-top: none; }
.k { opacity: .65; font-size: 12px; }
.v { font-weight: 600; font-size: 13px; }
.walletConnected {
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; margin-top: 16px; padding: 16px;
  background: rgba(0,0,0,.2); border-radius: 14px; border: 1px solid rgba(255,255,255,.06);
}
.walletDisplay { display: flex; flex-direction: column; gap: 4px; }
.walletLabel { font-size: 12px; opacity: 0.5; }
.walletAddr { font-family: monospace; font-size: 14px; color: rgba(139,92,246,1); }
.walletNotConnected {
  margin-top: 16px; text-align: center; padding: 24px;
  background: rgba(0,0,0,.2); border-radius: 14px; border: 1px dashed rgba(255,255,255,.1);
}
.connectPrompt { font-size: 14px; opacity: 0.6; margin-bottom: 16px; }
.connectWalletBtn {
  display: inline-block;
  background: linear-gradient(135deg, rgba(139,92,246,.9), rgba(109,40,217,.9));
  border-color: transparent; text-decoration: none;
  padding: 14px 28px; font-size: 15px;
}

/* ==================================== */
/* MINT PROGRESS TRACKER                */
/* ==================================== */
.progressTracker {
  margin-top: 12px;
  padding: 16px;
  border-radius: 16px;
  background: rgba(56,189,248,.04);
  border: 1px solid rgba(56,189,248,.15);
  animation: fadeIn .2s;
}
.progressTrackerDone {
  background: rgba(34,197,94,.04);
  border-color: rgba(34,197,94,.2);
}
.progressHeader {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 10px;
}
.progressTitle {
  font-weight: 700; font-size: 14px;
}
.progressCount {
  font-size: 13px; opacity: .7; font-weight: 600;
}
.progressBar {
  height: 6px; border-radius: 3px;
  background: rgba(255,255,255,.08);
  overflow: hidden; display: flex;
  margin-bottom: 8px;
  position: relative;
}
.progressFill {
  height: 100%;
  border-radius: 3px;
  transition: width .6s cubic-bezier(.4,0,.2,1);
}
.progressFillActive {
  background: linear-gradient(90deg, rgba(56,189,248,.7), rgba(139,92,246,.8), rgba(56,189,248,.7));
  background-size: 200% 100%;
  animation: shimmer 2s ease infinite;
}
.progressFillDone {
  background: linear-gradient(90deg, rgba(34,197,94,.9), rgba(56,189,248,.9));
}
@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
.progressFillFailed {
  height: 100%;
  background: rgba(239,68,68,.7);
  border-radius: 3px;
  transition: width .4s ease;
}
/* Rotating message */
.progressMessage {
  height: 22px;
  margin-bottom: 12px;
  overflow: hidden;
}
.progressMessageText {
  display: block;
  font-size: 12px;
  opacity: .5;
  font-style: italic;
  transition: opacity .3s, transform .3s;
}
.progressMessageIn {
  opacity: .5;
  transform: translateY(0);
}
.progressMessageOut {
  opacity: 0;
  transform: translateY(-6px);
}
.progressMessageDone {
  font-size: 12px;
  color: rgba(34,197,94,.8);
  font-weight: 600;
}
.progressItems {
  display: flex; flex-direction: column; gap: 6px;
}
.progressItem {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(0,0,0,.15);
  border: 1px solid rgba(255,255,255,.04);
  transition: border-color .3s, background .3s;
}
.progressItemDone {
  border-color: rgba(34,197,94,.12);
  background: rgba(34,197,94,.03);
}
.progressItemIcon { flex-shrink: 0; }
.progressDot {
  width: 24px; height: 24px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 800;
  transition: all .3s;
}
.progressDotOk {
  background: rgba(34,197,94,.15); color: rgba(34,197,94,1);
  border: 1px solid rgba(34,197,94,.3);
  animation: popIn .3s cubic-bezier(.175,.885,.32,1.275);
}
@keyframes popIn {
  0% { transform: scale(0); }
  100% { transform: scale(1); }
}
.progressDotActive {
  background: rgba(56,189,248,.1);
  border: 1px solid rgba(56,189,248,.3);
}
.progressDotSpin {
  width: 14px; height: 14px;
  border: 2px solid rgba(56,189,248,.2);
  border-top-color: rgba(56,189,248,.9);
  border-radius: 50%;
  animation: spin .7s linear infinite;
}
.progressDotErr {
  background: rgba(239,68,68,.15); color: rgba(239,68,68,1);
  border: 1px solid rgba(239,68,68,.3);
}
.progressDotWait {
  background: rgba(255,255,255,.05); color: rgba(255,255,255,.3);
  border: 1px solid rgba(255,255,255,.08);
}
.progressItemName {
  flex: 1; font-size: 13px; font-weight: 600;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.progressItemStatus { font-size: 12px; font-weight: 700; flex-shrink: 0; }
.progressStatusOk { color: rgba(34,197,94,1); }
.progressStatusActive { color: rgba(56,189,248,1); }
.progressStatusErr { color: rgba(239,68,68,1); }
.progressStatusWait { color: rgba(255,255,255,.3); }

/* Legacy tab */
.legacyBadge {
  padding: 6px 14px; border-radius: 999px;
  background: rgba(245,158,11,.1); border: 1px solid rgba(245,158,11,.25);
  color: rgba(245,158,11,.9); font-size: 12px; font-weight: 700; letter-spacing: .03em;
}
.legacyBadgeSmall {
  padding: 4px 10px; border-radius: 999px;
  background: rgba(245,158,11,.1); border: 1px solid rgba(245,158,11,.2);
  color: rgba(245,158,11,.8); font-size: 11px; font-weight: 700; margin-left: 8px;
}
.nftCardLegacy { border-color: rgba(245,158,11,.1) !important; }
.nftCardLegacy:hover { border-color: rgba(245,158,11,.25) !important; }
.legacyTag {
  position: absolute; bottom: 10px; left: 10px;
  padding: 3px 8px; border-radius: 6px;
  background: rgba(0,0,0,.7); border: 1px solid rgba(245,158,11,.3);
  color: rgba(245,158,11,.9); font-size: 9px; font-weight: 800;
  letter-spacing: .08em; backdrop-filter: blur(4px);
}
.legacyLoading {
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; padding: 48px 16px; gap: 12px;
}
.legacyEmpty { text-align: center; padding: 48px 16px; opacity: .5; }
`;