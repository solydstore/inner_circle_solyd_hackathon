import { NextRequest, NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { customerId, orderId, lineItemIds, walletAddress, orderIds } = body;

    if (!customerId) {
      return NextResponse.json(
        { success: false, error: "Missing customerId" },
        { status: 400 }
      );
    }
    if (!walletAddress) {
      return NextResponse.json(
        { success: false, error: "Missing walletAddress" },
        { status: 400 }
      );
    }

    // Handle multiple orderIds (from vip-client.tsx claimSelected)
    if (orderIds && Array.isArray(orderIds)) {
      const results = [];
      for (const oid of orderIds) {
        try {
          const result = await solydServerCall<{
            success: boolean;
            claimId?: string;
            lineItems?: Array<{ lineItemId: string; status: string }>;
            error?: string;
          }>("/api/claim/start", {
            customerId,
            orderId: oid,
            lineItemIds: [],
            walletAddress,
          });
          results.push({ orderId: oid, ...result });
        } catch (e: any) {
          results.push({ orderId: oid, success: false, error: e.message });
        }
      }

      const allSuccess = results.every((r) => r.success);
      return NextResponse.json(
        { success: allSuccess, results },
        { status: allSuccess ? 202 : 207 }
      );
    }

    // Single orderId
    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "Missing orderId" },
        { status: 400 }
      );
    }

    const result = await solydServerCall<{
      success: boolean;
      message?: string;
      claimId?: string;
      lineItems?: Array<{ lineItemId: string; status: string }>;
      error?: string;
    }>("/api/claim/start", {
      customerId,
      orderId,
      lineItemIds: lineItemIds || [],
      walletAddress,
    });

    return NextResponse.json(result, { status: result.success ? 202 : 400 });
  } catch (error: any) {
    console.error("[/api/solyd/claim/start] Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to start claim" },
      { status: 500 }
    );
  }
}