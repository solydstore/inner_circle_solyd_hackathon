import { NextRequest, NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { customerId, walletAddress, walletSource } = body;

    if (!customerId || !walletAddress) {
      return NextResponse.json(
        { success: false, error: "Missing customerId or walletAddress" },
        { status: 400 }
      );
    }

    const result = await solydServerCall<{
      success: boolean;
      walletAddress?: string;
      error?: string;
    }>("/api/wallet/save", {
      customerId,
      walletAddress,
      walletSource: walletSource || "external",
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[/api/solyd/wallet/save] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save wallet" },
      { status: 500 }
    );
  }
}