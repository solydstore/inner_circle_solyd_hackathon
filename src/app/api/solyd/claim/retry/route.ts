import { NextRequest, NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { customerId, orderId, lineItemId, walletAddress } = body;

    if (!customerId || !orderId || !lineItemId || !walletAddress) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    const result = await solydServerCall<{
      success: boolean;
      error?: string;
    }>("/api/claim/retry", {
      customerId, 
      orderId,
      lineItemId,
      walletAddress,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[/api/solyd/claim/retry] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to retry claim" },
      { status: 500 }
    );
  }
}