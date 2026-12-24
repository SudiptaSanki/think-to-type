import { AuthConfigError } from "./errors";
import type { AuthProvider } from "@/types/auth";

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/**
 * Cloudflare bindings and Worker secrets used by authentication. This module
 * deliberately has no runtime dependency on Next.js or OpenNext so the auth
 * policy can be unit tested in plain Node.
 */
export interface AuthEnv {
  APP_ENV?: string;
  APP_ORIGIN?: string;
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  AUTH_RATE_LIMITER?: RateLimitBinding;
  AUTH_INIT_LIMIT?: string;
  AUTH_INIT_WINDOW?: string;
  AUTH_CALLBACK_LIMIT?: string;
  AUTH_CALLBACK_WINDOW?: string;
  AUTH_CREATE_LIMIT?: string;
  AUTH_CREATE_WINDOW?: string;
  AUTH_USERNAME_LIMIT?: string;
  AUTH_USERNAME_WINDOW?: string;
  AUTH_SESSION_LIMIT?: string;
  AUTH_SESSION_WINDOW?: string;
  AUTH_ANALYTICS_LIMIT?: string;
  AUTH_ANALYTICS_WINDOW?: string;
  AUTH_LOGOUT_LIMIT?: string;
  AUTH_LOGOUT_WINDOW?: string;
  AUTH_CHALLENGE_LIMIT?: string;
  AUTH_CHALLENGE_WINDOW?: string;
  AUTH_SCORE_LIMIT?: string;
  AUTH_SCORE_WINDOW?: string;
  AUTH_PROFILE_LIMIT?: string;
  AUTH_PROFILE_WINDOW?: string;
  AUTH_LEADERBOARD_LIMIT?: string;
  AUTH_LEADERBOARD_WINDOW?: string;
  STAGING_AUTH_FIXTURE_ENABLED?: string;
  STAGING_D1_PROBE_ENABLED?: string;
}

export function getAppEnv(env: AuthEnv): string {
  const nodeEnv = typeof process !== "undefined" ? process.env?.NODE_ENV : undefined;
  return env.APP_ENV ?? (nodeEnv === "development" ? "development" : "production");
}

export function requireAuthSecret(env: AuthEnv): string {
  const secret = env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) throw new AuthConfigError();
  return secret;
}

/** Optional secret for paths that must keep working (legacy hashes) without one. */
export function getOptionalAuthSecret(env: AuthEnv): string | undefined {
  const secret = env.AUTH_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : undefined;
}

export function requireProviderCredentials(env: AuthEnv, provider: AuthProvider) {
  const clientId = provider === "google" ? env.GOOGLE_CLIENT_ID?.trim() : env.GITHUB_CLIENT_ID?.trim();
  const clientSecret =
    provider === "google" ? env.GOOGLE_CLIENT_SECRET?.trim() : env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) throw new AuthConfigError();
  return { clientId, clientSecret };
}

export function getTurnstileSecret(env: AuthEnv): string {
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) throw new AuthConfigError();
  return secret;
}

export function getTurnstileSiteKey(env: AuthEnv): string {
  return env.TURNSTILE_SITE_KEY?.trim() ?? "";
}
