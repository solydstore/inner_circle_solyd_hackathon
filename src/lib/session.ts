import { getCookie, SESSION_COOKIE } from "./cookies";
import { unseal } from "./sealed-cookie";

type Session = {
  accessToken: string;
  accessTokenExpiresAt: number;
};

/**
 * Verify the Shopify session cookie on API routes.
 * Returns the session if valid, null if not.
 * Use this to protect any API route from unauthenticated access.
 */
export async function verifySession(): Promise<Session | null> {
  const cookie = await getCookie(SESSION_COOKIE);
  if (!cookie) return null;

  const session = await unseal<Session>(cookie);
  if (!session) return null;

  if (Date.now() > session.accessTokenExpiresAt) return null;

  return session;
}