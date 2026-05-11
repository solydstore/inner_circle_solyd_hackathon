import { NextRequest, NextResponse } from "next/server";
import { verifySession } from "./lib/session";

// 🔴 CRITICAL: Must run in Node.js runtime because sealed-cookie.ts
// uses Node.js crypto.createHash() which is NOT available in Edge runtime.
// Without this, unseal() silently fails and ALL /api/solyd/* calls get 401.
export const runtime = "nodejs";

export const config = {
  // Protect all /api/solyd/* routes except health check
  matcher: ["/api/solyd/:path*"],
};

export async function middleware(request: NextRequest) {
  // Allow health check without auth
  if (request.nextUrl.pathname === "/api/solyd/health") {
    return NextResponse.next();
  }

  const session = await verifySession();

  if (!session) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  return NextResponse.next();
}