// FILE: src/app/api/solyd/nfts/route.ts
// Fetches compressed NFTs from Helius DAS API for the NEW-system SBTs.
// All SBTs (new and legacy) are minted on Solana mainnet.
// Prefers HELIUS_RPC_URL_MAINNET, falls back to HELIUS_RPC_URL.
//
// Supports two modes:
//   - { walletAddress } -> getAssetsByOwner (all NFTs for a wallet)
//   - { assetIds }      -> getAsset per ID (specific NFTs regardless of owner)

import { NextRequest, NextResponse } from "next/server";

const HELIUS_RPC_URL =
  process.env.HELIUS_RPC_URL_MAINNET || process.env.HELIUS_RPC_URL!;

interface DasAsset {
  id: string;
  content: {
    json_uri: string;
    metadata: {
      name: string;
      symbol: string;
      description?: string;
    };
    links?: {
      image?: string;
      external_url?: string;
      animation_url?: string;
    };
    files?: Array<{ uri: string; cdn_uri?: string; mime?: string }>;
  };
  compression: {
    compressed: boolean;
    tree: string;
    leaf_id: number;
    asset_hash: string;
  };
  ownership: {
    owner: string;
    delegate: string | null;
    frozen: boolean;
  };
  grouping: Array<{ group_key: string; group_value: string }>;
  authorities: Array<{ address: string; scopes: string[] }>;
  mutable: boolean;
  burnt: boolean;
  supply: { edition_nonce: number | null } | null;
  creators?: Array<{ address: string; share: number; verified: boolean }>;
}

function mapAsset(asset: DasAsset) {
  const imageUri =
    asset.content.links?.image ||
    asset.content.files?.[0]?.cdn_uri ||
    asset.content.files?.[0]?.uri ||
    null;

  const animationUrl =
    asset.content.links?.animation_url ||
    asset.content.files?.find((f) => f.mime?.startsWith("video/"))?.cdn_uri ||
    asset.content.files?.find((f) => f.mime?.startsWith("video/"))?.uri ||
    null;

  return {
    assetId: asset.id,
    name: asset.content.metadata.name,
    symbol: asset.content.metadata.symbol,
    description: asset.content.metadata.description || null,
    image: imageUri,
    animationUrl,
    jsonUri: asset.content.json_uri,
    compressed: asset.compression.compressed,
    tree: asset.compression.tree,
    owner: asset.ownership.owner,
    frozen: asset.ownership.frozen,
    collection:
      asset.grouping.find((g) => g.group_key === "collection")
        ?.group_value || null,
    burnt: asset.burnt,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { walletAddress, assetIds } = body;

    if (!walletAddress && (!assetIds || !Array.isArray(assetIds) || assetIds.length === 0)) {
      return NextResponse.json(
        { success: false, error: "Missing walletAddress or assetIds" },
        { status: 400 }
      );
    }

    if (!HELIUS_RPC_URL) {
      return NextResponse.json(
        { success: false, error: "Helius RPC not configured (set HELIUS_RPC_URL)" },
        { status: 503 }
      );
    }

    // Mode 1: Fetch by asset IDs (regardless of current owner)
    if (assetIds && Array.isArray(assetIds) && assetIds.length > 0) {
      const validIds = assetIds.filter(
        (id: unknown) => typeof id === "string" && id.length > 0
      ) as string[];

      const RETRY_DELAYS = [0, 350, 900]; // 3 attempts: immediate, +350ms, +900ms

      async function fetchOne(assetId: string) {
        let lastErr: unknown = null;
        for (const wait of RETRY_DELAYS) {
          if (wait > 0) await new Promise((r) => setTimeout(r, wait));
          try {
            const response = await fetch(HELIUS_RPC_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                jsonrpc: "2.0",
                id: `getAsset-${assetId}`,
                method: "getAsset",
                params: { id: assetId },
              }),
            });

            if (!response.ok) throw new Error(`Helius error: ${response.status}`);
            const rpcResult = (await response.json()) as {
              result?: DasAsset;
              error?: { message: string };
            };
            if (rpcResult.error)
              throw new Error(rpcResult.error.message || "Asset not found");
            if (!rpcResult.result) throw new Error("Asset not found");

            return mapAsset(rpcResult.result);
          } catch (err) {
            lastErr = err;
            // continue to next retry
          }
        }
        throw lastErr instanceof Error ? lastErr : new Error("Asset not found");
      }

      const results = await Promise.allSettled(validIds.map(fetchOne));

      const nfts: ReturnType<typeof mapAsset>[] = [];
      const failed: Array<{ assetId: string; error: string }> = [];

      results.forEach((r, i) => {
        if (r.status === "fulfilled") {
          nfts.push(r.value);
        } else {
          const reason = r.reason;
          failed.push({
            assetId: validIds[i],
            error: reason instanceof Error ? reason.message : String(reason),
          });
        }
      });

      if (failed.length > 0) {
        console.warn(
          `[/api/solyd/nfts] ${failed.length}/${validIds.length} asset(s) failed after retries:`,
          failed
        );
      }

      return NextResponse.json({
        success: true,
        nfts,
        failed: failed.length > 0 ? failed : undefined,
        total: nfts.length,
        requested: validIds.length,
      });
    }

    // Mode 2: Fetch by wallet owner (getAssetsByOwner)
    const response = await fetch(HELIUS_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "getAssetsByOwner",
        method: "getAssetsByOwner",
        params: {
          ownerAddress: walletAddress,
          page: 1,
          limit: 1000,
          displayOptions: {
            showCollectionMetadata: true,
            showUnverifiedCollections: false,
          },
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("[/api/solyd/nfts] Helius error:", response.status, text);
      return NextResponse.json(
        { success: false, error: "Failed to fetch NFTs from chain" },
        { status: 502 }
      );
    }

    const rpcResult = await response.json();

    if (rpcResult.error) {
      console.error("[/api/solyd/nfts] RPC error:", rpcResult.error);
      return NextResponse.json(
        { success: false, error: rpcResult.error.message || "RPC error" },
        { status: 502 }
      );
    }

    const assets: DasAsset[] = rpcResult.result?.items || [];
    const nfts = assets.map(mapAsset);

    return NextResponse.json({
      success: true,
      nfts,
      total: nfts.length,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch NFTs";
    console.error("[/api/solyd/nfts] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}