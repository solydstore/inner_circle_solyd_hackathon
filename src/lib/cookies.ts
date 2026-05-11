import { cookies } from "next/headers";

export const OAUTH_COOKIE = "__Host-vip_oauth";
export const SESSION_COOKIE = "__Host-vip_session";

export async function setHttpOnlyCookie(name: string, value: string, maxAgeSeconds: number) {
  (await cookies()).set(name, value, {
    httpOnly: true,
    secure: true,        // requires HTTPS (which you’ll have on Vercel/tunnel)
    sameSite: "lax",     // important for OAuth redirects
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function getCookie(name: string) {
  return (await cookies()).get(name)?.value ?? null;
}

export async function clearCookie(name: string) {
  (await cookies()).set(name, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}