import { NextResponse } from "next/server";
import { solydServerCall } from "@/lib/solyd-api";

export async function GET() {
  try {
    const result = await solydServerCall<{
      server: string;
      timestamp: string;
      redis?: { configured: boolean; connected: boolean };
      queue?: {
        waiting: number;
        active: number;
        completed: number;
        failed: number;
      };
    }>("/api/health/status", undefined, "GET");

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[/api/solyd/health] Error:", error);
    return NextResponse.json(
      { status: "error", error: error.message || "Server unreachable" },
      { status: 503 }
    );
  }
}