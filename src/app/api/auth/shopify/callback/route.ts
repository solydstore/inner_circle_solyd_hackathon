import { NextResponse } from "next/server";
import { clearCookie, getCookie, OAUTH_COOKIE, SESSION_COOKIE, setHttpOnlyCookie } from "../../../../../lib/cookies";
import { unseal, seal } from "../../../../../lib/sealed-cookie";
import { createRemoteJWKSet, jwtVerify } from "jose";

export const runtime = "nodejs";

const TOKEN_ENDPOINT =
  "https://shopify.com/authentication/89790841174/oauth/token";

const JWKS_URI =
  "https://shopify.com/authentication/89790841174/.well-known/jwks.json";

const ISSUER =
  "https://shopify.com/authentication/89790841174";

type OAuthTmp = { state: string; nonce: string; verifier: string };

export async function GET(req: Request) {
  const clientId = process.env.SHOPIFY_CUSTOMER_CLIENT_ID!;
  const clientSecret = process.env.SHOPIFY_CUSTOMER_CLIENT_SECRET!;
  const appUrl = process.env.APP_URL!;

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");

  const oauthCookie = await getCookie(OAUTH_COOKIE);
  const tmp = oauthCookie ? await unseal<OAuthTmp>(oauthCookie) : null;

  if (!code || !returnedState || !tmp || tmp.state !== returnedState) {
    clearCookie(OAUTH_COOKIE);
    return NextResponse.redirect(`${appUrl}/?error=bad_oauth_state`);
  }

  const redirectUri = `${appUrl}/api/auth/shopify/callback`;
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const tokenRes = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basic}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      redirect_uri: redirectUri,
      code,
      code_verifier: tmp.verifier,
    }),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    console.error("TOKEN ERROR:", text);
    clearCookie(OAUTH_COOKIE);
    return NextResponse.redirect(`${appUrl}/?error=token_exchange_failed`);
  }

  const tokenJson = await tokenRes.json();


  const jwks = createRemoteJWKSet(new URL(JWKS_URI));

  const verified = await jwtVerify(tokenJson.id_token, jwks, {
    issuer: ISSUER,
    audience: clientId,
  });

  if (verified.payload.nonce !== tmp.nonce) {
    clearCookie(OAUTH_COOKIE);
    return NextResponse.redirect(`${appUrl}/?error=invalid_nonce`);
  }

  const sessionTtl = Math.min(tokenJson.expires_in, 60 * 60);

  const sessionBlob = await seal(
    {
      accessToken: tokenJson.access_token, // STORE EXACT TOKEN
      accessTokenExpiresAt: Date.now() + sessionTtl * 1000,
    },
    sessionTtl
  );


  setHttpOnlyCookie(SESSION_COOKIE, sessionBlob, sessionTtl);
  clearCookie(OAUTH_COOKIE);

  // 🔴 CHANGED: redirect back to / so onboarding flow can continue
  // The landing page checks session + wallet to determine which step to show
  return NextResponse.redirect(`${appUrl}/`);
}