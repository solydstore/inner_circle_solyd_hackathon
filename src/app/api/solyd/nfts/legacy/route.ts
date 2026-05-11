// FILE: src/app/api/solyd/nfts/legacy/route.ts
// Legacy NFTs are read from Solana MAINNET via the Helius DAS API.
// New-system SBTs (also on mainnet) are read by /api/solyd/nfts.

import { NextRequest, NextResponse } from "next/server";

const HELIUS_MAINNET =
  process.env.HELIUS_RPC_URL_MAINNET || process.env.HELIUS_RPC_URL!;

interface LegacyNftResult {
  assetId: string;
  name: string;
  symbol: string;
  description: string | null;
  image: string | null;
  animationUrl: string | null;
  jsonUri: string | null;
  owner: string | null;
  frozen: boolean;
  compressed: boolean;
  burnt: boolean;
  collection: string | null;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { assetIds } = body;

    if (!assetIds || !Array.isArray(assetIds) || assetIds.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing or empty assetIds array" },
        { status: 400 }
      );
    }

    if (assetIds.length > 50) {
      return NextResponse.json(
        { success: false, error: "Maximum 50 assets per request" },
        { status: 400 }
      );
    }

    if (!HELIUS_MAINNET) {
      return NextResponse.json(
        { success: false, error: "Helius mainnet RPC not configured" },
        { status: 503 }
      );
    }

    const RETRY_DELAYS = [0, 350, 900]; // 3 attempts: immediate, +350ms, +900ms

    async function fetchOne(assetId: string): Promise<LegacyNftResult> {
      let lastErr: unknown = null;
      for (const wait of RETRY_DELAYS) {
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        try {
          const response = await fetch(HELIUS_MAINNET, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: `getAsset-${assetId}`,
              method: "getAsset",
              params: { id: assetId },
            }),
          });

          if (!response.ok) {
            throw new Error(`Helius error: ${response.status}`);
          }

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const rpcResult = (await response.json()) as any;

          if (rpcResult.error) {
            throw new Error(rpcResult.error.message || "Asset not found");
          }

          const asset = rpcResult.result;
          if (!asset) {
            throw new Error("Asset not found");
          }

          const imageUri =
            asset.content?.links?.image ||
            asset.content?.files?.[0]?.cdn_uri ||
            asset.content?.files?.[0]?.uri ||
            null;

          const animationUrl =
            asset.content?.links?.animation_url ||
            asset.content?.files?.find((f: { mime?: string }) =>
              f.mime?.startsWith("video/")
            )?.cdn_uri ||
            asset.content?.files?.find((f: { mime?: string }) =>
              f.mime?.startsWith("video/")
            )?.uri ||
            null;

          return {
            assetId: asset.id,
            name: asset.content?.metadata?.name || "Unknown",
            symbol: asset.content?.metadata?.symbol || "",
            description: asset.content?.metadata?.description || null,
            image: imageUri,
            animationUrl,
            jsonUri: asset.content?.json_uri || null,
            owner: asset.ownership?.owner || null,
            frozen: asset.ownership?.frozen || false,
            compressed: asset.compression?.compressed || false,
            burnt: asset.burnt || false,
            collection:
              asset.grouping?.find(
                (g: { group_key: string; group_value: string }) =>
                  g.group_key === "collection"
              )?.group_value || null,
          };
        } catch (err) {
          lastErr = err;
          // continue to next retry
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error("Asset not found");
    }

    const results = await Promise.allSettled(
      assetIds.map((assetId: string) => fetchOne(assetId))
    );

    const nfts: LegacyNftResult[] = [];
    const failed: Array<{ assetId: string; error: string }> = [];

    results.forEach((result, i) => {
      if (result.status === "fulfilled") {
        nfts.push(result.value);
      } else {
        failed.push({ assetId: assetIds[i], error: result.reason?.message || "Unknown error" });
      }
    });

    return NextResponse.json({
      success: true,
      nfts,
      failed: failed.length > 0 ? failed : undefined,
      total: nfts.length,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch legacy NFTs";
    console.error("[/api/solyd/nfts/legacy] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}