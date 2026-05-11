import { NextRequest, NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { customerId } = body;

    if (!customerId) {
      return NextResponse.json(
        { success: false, error: "Missing customerId" },
        { status: 400 }
      );
    }

    const result = await solydServerCall<{
      success: boolean;
      walletAddress?: string | null;
      error?: string;
    }>("/api/wallet/get", { customerId });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[/api/solyd/wallet/get] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to get wallet" },
      { status: 500 }
    );
  }
}