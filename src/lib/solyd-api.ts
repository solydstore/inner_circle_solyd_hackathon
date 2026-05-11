// Server-side only - never import this in client components
import crypto from 'crypto';

const SOLYD_SERVER_URL = process.env.SOLYD_SERVER_URL!;
const SOLYD_API_SECRET = process.env.SOLYD_API_SECRET!;

/**
 * Generate HMAC signature for a request.
 *
 * Signs: timestamp + ":" + METHOD + ":" + path + ":" + body
 * Using HMAC-SHA256 with the shared API secret.
 */
function signRequest(
  method: string,
  path: string,
  body: string,
  timestamp: string
): string {
  const payload = `${timestamp}:${method}:${path}:${body}`;
  return crypto
    .createHmac('sha256', SOLYD_API_SECRET)
    .update(payload)
    .digest('hex');
}

/**
 * Extract the path from a full endpoint string.
 * e.g. "/api/claim/start" -> "/start" (path relative to the route mount)
 *
 * Note: Express sees req.path as the path AFTER the route mount point.
 * For /api/claim/start mounted at /api/claim, req.path = "/start".
 * We need to sign with the same path Express will see.
 */
function getExpressPath(endpoint: string): string {
  // endpoint is like "/api/claim/start", "/api/wallet/save", "/api/events/claim"
  // Express mounts:
  //   /api/claim  -> claim routes  -> req.path = "/start", "/status", "/retry"
  //   /api/wallet -> wallet routes -> req.path = "/save", "/:customerId"
  //   /api/events -> events routes -> req.path = "/claim"
  //   /api/health -> health routes -> req.path = "/", "/status"
  //
  // Pattern: strip the first two path segments (/api/routeGroup)
  const parts = endpoint.split('/').filter(Boolean); // ["api", "claim", "start"]
  if (parts.length <= 2) return '/';
  return '/' + parts.slice(2).join('/'); // "/start"
}

export async function solydServerCall<T>(
  endpoint: string,
  body?: Record<string, unknown>,
  method: 'GET' | 'POST' = 'POST'
): Promise<T> {
  const bodyStr = body && method !== 'GET' ? JSON.stringify(body) : '{}';
  const timestamp = Date.now().toString();
  const expressPath = getExpressPath(endpoint);
  const signature = signRequest(method, expressPath, bodyStr, timestamp);

  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-api-secret': SOLYD_API_SECRET,
      'x-request-timestamp': timestamp,
      'x-request-signature': signature,
    },
  };

  if (body && method !== 'GET') {
    options.body = bodyStr;
  }

  const res = await fetch(`${SOLYD_SERVER_URL}${endpoint}`, options);
  const data = await res.json();

  if (!res.ok) {
    console.error('[SOLYD API] Error:', res.status, data);
    throw new Error(data.error || `Server error: ${res.status}`);
  }

  return data as T;
}

/**
 * Generate auth headers for non-JSON requests (like SSE).
 * Use this when you need to manually construct a fetch call.
 */
export function getAuthHeaders(
  method: string,
  expressPath: string,
  body: string = '{}'
): Record<string, string> {
  const timestamp = Date.now().toString();
  const signature = signRequest(method, expressPath, body, timestamp);

  return {
    'x-api-secret': SOLYD_API_SECRET,
    'x-request-timestamp': timestamp,
    'x-request-signature': signature,
  };
}