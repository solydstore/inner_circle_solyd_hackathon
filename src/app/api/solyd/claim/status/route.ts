import { NextRequest, NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

type MintData = {
  sku: string;
  mint_status: "unclaimed" | "in_progress" | "minted" | "failed";
  wallet_address?: string;
  asset_id?: string;
  txn_hash?: string;
  claimed_at?: string;
  attempts?: number;
  last_error?: string;
};

type ClaimStatusResponse = {
  success: boolean;
  metadata?: Record<string, MintData>;
  queue?: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
  error?: string;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Missing orderId" },
        { status: 400 }
      );
    }

    const result = await solydServerCall<ClaimStatusResponse>("/api/claim/status", { orderId });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to get claim status";
    console.error("[/api/solyd/claim/status] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}