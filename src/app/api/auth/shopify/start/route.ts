import { NextResponse } from "next/server";
import { generateCodeChallenge, generateCodeVerifier, generateNonce, generateState } from "../../../../../lib/pkcs";
import { seal } from "../../../../../lib/sealed-cookie";
import { OAUTH_COOKIE, setHttpOnlyCookie } from "../../../../../lib/cookies";

export const runtime = "nodejs";

// 🔴 Use YOUR Hydrogen authorization endpoint
const AUTHORIZATION_ENDPOINT =
  "https://shopify.com/authentication/89790841174/oauth/authorize";

export async function GET() {
  const clientId = process.env.SHOPIFY_CUSTOMER_CLIENT_ID!;
  const appUrl = process.env.APP_URL!;

  const state = generateState();
  const nonce = generateNonce();
  const verifier = generateCodeVerifier();
  const challenge = generateCodeChallenge(verifier);

  // Store PKCE data temporarily
  const oauthBlob = await seal({ state, nonce, verifier }, 10 * 60);
  setHttpOnlyCookie(OAUTH_COOKIE, oauthBlob, 10 * 60);

  const redirectUri = `${appUrl}/api/auth/shopify/callback`;

  const authUrl = new URL(AUTHORIZATION_ENDPOINT);
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "openid email customer-account-api:full");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("nonce", nonce);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  return NextResponse.redirect(authUrl.toString());
}