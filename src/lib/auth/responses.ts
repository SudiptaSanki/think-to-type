import type { AuthEnv } from "./env-core";

export function authEnvOrigin(env: AuthEnv): string | null {
  try {
    return env.APP_ORIGIN ? new URL(env.APP_ORIGIN).origin : null;
  } catch {
    return null;
  }
}

export function applyApiSecurityHeaders(headers: Headers): void {
  if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
  if (!headers.has("X-Frame-Options")) headers.set("X-Frame-Options", "DENY");
  if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (!headers.has("Cross-Origin-Opener-Policy")) headers.set("Cross-Origin-Opener-Policy", "same-origin");
  if (!headers.has("Permissions-Policy")) {
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  }
}

export function noStoreJson(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json; charset=utf-8");
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
  applyApiSecurityHeaders(headers);
  return new Response(JSON.stringify(body), { ...init, headers });
}

export function noStoreRedirect(url: URL | string, status = 303, headersInit?: HeadersInit): Response {
  const headers = new Headers(headersInit);
  headers.set("Location", url instanceof URL ? url.toString() : url);
  headers.set("Cache-Control", "no-store");
  applyApiSecurityHeaders(headers);
  return new Response(null, { status, headers });
}

/** Redirect to the login page with a generic, non-enumerating error code. */
export function redirectToLogin(origin: string, code: string, retryAfter?: number): Response {
  const url = new URL("/login", origin);
  url.searchParams.set("error", code);
  const headers = new Headers();
  if (retryAfter !== undefined) headers.set("Retry-After", String(retryAfter));
  return noStoreRedirect(url, 303, headers);
}

/**
 * Redirect back to an allowlisted app page (for example `/profile` after a
 * failed link attempt). The path must already have passed `safeRedirectPath`.
 */
export function redirectWithError(
  origin: string,
  path: string,
  code: string,
  retryAfter?: number,
): Response {
  const url = new URL(path, origin);
  url.searchParams.set("error", code);
  const headers = new Headers();
  if (retryAfter !== undefined) headers.set("Retry-After", String(retryAfter));
  return noStoreRedirect(url, 303, headers);
}
