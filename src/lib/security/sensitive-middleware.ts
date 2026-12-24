import { pepperedHashHex } from "@/lib/auth/crypto";
import { isSensitiveRequestPath } from "./sensitive-paths";

export function blockedSensitiveResponse(method: string): Response {
  return new Response(method.toUpperCase() === "HEAD" ? null : "Not Found", {
    status: 404,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      "Content-Type": "text/plain; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });
}

/**
 * Honeypot hit logging. Sensitive/decoy paths never serve data; hits are
 * recorded as structured logs for alerting. Only a peppered HMAC prefix of
 * the client IP is recorded (never the raw IP, headers, or query string),
 * and logging failures never change the blocked response.
 */
async function logHoneypotHit(request: Request, pathname: string, secret?: string): Promise<void> {
  try {
    const ip = request.headers.get("cf-connecting-ip")?.trim();
    const ipHash = secret && ip ? (await pepperedHashHex(ip, secret, "honeypot-ip-v1")).slice(0, 16) : undefined;
    console.warn(
      JSON.stringify({
        scope: "security",
        event: "honeypot_hit",
        timestamp: new Date().toISOString(),
        method: request.method.toUpperCase(),
        path: pathname.slice(0, 128),
        ...(ipHash ? { ipHash } : {}),
      }),
    );
  } catch {
    // Never let telemetry break the block response.
  }
}

export async function handleSensitiveMiddlewareRequest(
  request: Request,
  next: () => Promise<Response>,
  secret?: string,
): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  if (isSensitiveRequestPath(pathname)) {
    await logHoneypotHit(request, pathname, secret);
    return blockedSensitiveResponse(request.method);
  }
  return next();
}
