import { NextRequest, NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { orderNames } = body;

    if (!orderNames || !Array.isArray(orderNames) || orderNames.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing or empty orderNames" },
        { status: 400 }
      );
    }

    const result = await solydServerCall<{
      success: boolean;
      orders?: Array<{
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
      }>;
      total?: number;
      error?: string;
    }>("/api/legacy/orders", { orderNames });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch legacy orders";
    console.error("[/api/solyd/legacy/orders] Error:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}