// FILE: src/app/api/solyd/claim/events/route.ts
//
// Proxies the SSE stream from Heroku to the browser.
// The browser connects here; this route opens a connection to Heroku's
// /api/events/claim?claimId=xxx and pipes events through.

import { NextRequest } from "next/server";
import { getAuthHeaders } from "@/lib/solyd-api";

const SOLYD_SERVER_URL = process.env.SOLYD_SERVER_URL!;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Allow SSE connections to stay open for up to 5 minutes.
// Requires Vercel Pro plan (Hobby is capped at 10s).
// If on Hobby, mints still complete via Heroku queue -- the client
// falls back to reload-recovery polling for status.
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const claimId = request.nextUrl.searchParams.get("claimId");

  if (!claimId) {
    return new Response(JSON.stringify({ error: "Missing claimId" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // The Express path after the /api/events mount is "/claim"
  // We sign against that path since that's what Express sees in req.path
  const authHeaders = getAuthHeaders("GET", "/claim", "{}");

  const upstreamUrl = `${SOLYD_SERVER_URL}/api/events/claim?claimId=${encodeURIComponent(claimId)}`;

  const upstreamResponse = await fetch(upstreamUrl, {
    headers: {
      ...authHeaders,
      Accept: "text/event-stream",
    },
    signal: request.signal,
  });

  if (!upstreamResponse.ok || !upstreamResponse.body) {
    const text = await upstreamResponse.text().catch(() => "Unknown error");
    console.error("[/api/solyd/claim/events] Upstream error:", upstreamResponse.status, text);
    return new Response(JSON.stringify({ error: "Failed to connect to event stream" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Pipe the SSE stream through to the client
  return new Response(upstreamResponse.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}