import crypto from "crypto";

export function b64url(buf: Buffer) {
  return buf.toString("base64url");
}

export function generateState() {
  return b64url(crypto.randomBytes(16));
}

export function generateNonce() {
  return b64url(crypto.randomBytes(16));
}

export function generateCodeVerifier() {
  return b64url(crypto.randomBytes(32));
}

export function generateCodeChallenge(verifier: string) {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}