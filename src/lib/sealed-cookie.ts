import crypto from "crypto";
import { EncryptJWT, jwtDecrypt } from "jose";

function getKey(): Uint8Array {
  const secret = process.env.SESSION_COOKIE_SECRET;
  if (!secret) throw new Error("Missing SESSION_COOKIE_SECRET");
  // Make a stable 32-byte key even if the secret is arbitrary length
  return crypto.createHash("sha256").update(secret).digest();
}

export async function seal<T extends object>(payload: T, ttlSeconds: number) {
  const key = getKey();
  const now = Math.floor(Date.now() / 1000);

  return new EncryptJWT(payload as any)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt(now)
    .setExpirationTime(now + ttlSeconds)
    .encrypt(key);
}

export async function unseal<T>(token: string): Promise<T | null> {
  try {
    const key = getKey();
    const { payload } = await jwtDecrypt(token, key);
    return payload as unknown as T;
  } catch {
    return null;
  }
}