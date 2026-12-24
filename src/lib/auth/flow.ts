import type { AppDb } from "@/lib/db";
import type { JWTVerifyGetKey } from "jose";
import { applyAccountDecision, resolveAccountDecision } from "./accounts";
import { constantTimeEqual, pkceChallenge, randomToken } from "./crypto";
import { requireAuthSecret, requireProviderCredentials, type AuthEnv } from "./env-core";
import { AuthError } from "./errors";
import { logAuthEvent } from "./log";
import { buildAuthorizationUrl, exchangeCode } from "./providers";
import { enforceRateLimit, hashRateLimitSubject } from "./rate-limit";
import { callbackUrl, resolveRequestOrigin, safeRedirectPath } from "./redirects";
import { createSession, revokeSession, type CreatedSession } from "./session";
import { consumeOAuthState, createOAuthState, type ConsumedOAuthState } from "./state";
import { verifyTurnstileForAction } from "./turnstile";
import { parseAuthProvider, type AuthUser } from "@/types/auth";

export interface BeginAuthInput {
  db: AppDb;
  env: AuthEnv;
  requestUrl: string;
  provider: unknown;
  redirectTo: unknown;
  linkUserId?: string | null;
  turnstileToken: unknown;
  clientIp: string;
  fetchImpl?: typeof fetch;
}

export interface BeginAuthResult {
  authorizationUrl: string;
  state: string;
  stateExpiresAt: Date;
}

export interface CompleteAuthInput {
  db: AppDb;
  env: AuthEnv;
  requestUrl: string;
  consumed: ConsumedOAuthState;
  code: unknown;
  currentUserId: string | null;
  currentSessionToken: string | null;
  clientIp: string;
  now?: Date;
  fetchImpl?: typeof fetch;
  jwks?: JWTVerifyGetKey;
}

export interface CompleteAuthResult {
  user: AuthUser;
  session: CreatedSession;
  redirectTo: string;
  created: boolean;
  linked: boolean;
}

/**
 * Start an OAuth authorization. The returned state must be stored in a
 * short-lived HttpOnly cookie by the route handler; the callback requires the
 * query state and the cookie state to match before the one-time D1 row is
 * consumed.
 */
export async function beginAuth(input: BeginAuthInput): Promise<BeginAuthResult> {
  const provider = parseAuthProvider(input.provider);
  if (!provider) throw new AuthError("invalid_request", 400);

  const secret = requireAuthSecret(input.env);
  const origin = resolveRequestOrigin(input.requestUrl, input.env);
  // Fail before creating a state row if provider credentials are missing.
  requireProviderCredentials(input.env, provider);
  const linkUserId = input.linkUserId?.trim() || null;
  if (linkUserId !== null && (linkUserId.length === 0 || linkUserId.length > 128)) {
    throw new AuthError("invalid_request", 400);
  }

  const turnstileAction = linkUserId ? "link" : "login";
  if (!input.clientIp || input.clientIp === "unknown") throw new AuthError("unavailable", 503);
  const subject = await hashRateLimitSubject(input.clientIp, secret);
  const limit = await enforceRateLimit({
    db: input.db,
    env: input.env,
    action: "init",
    subject,
  });
  if (!limit.allowed) throw new AuthError("rate_limited", 429, limit.retryAfter);

  // Spend the authoritative initiation quota before the external Siteverify
  // request so exhausted callers cannot amplify provider verification traffic.
  await verifyTurnstileForAction({
    env: input.env,
    action: turnstileAction,
    token: input.turnstileToken,
    origin,
    remoteIp: input.clientIp,
    fetchImpl: input.fetchImpl,
  });

  const redirectTo = linkUserId ? "/profile" : safeRedirectPath(input.redirectTo, "/profile");
  const codeVerifier = randomToken(32);
  const nonce = provider === "google" ? randomToken(16) : null;
  const challenge = await pkceChallenge(codeVerifier);
  const { state, expiresAt } = await createOAuthState(input.db, {
    provider,
    redirectTo,
    linkUserId,
    codeVerifier,
    nonce,
    turnstileAction,
    secret,
  });

  const authorizationUrl = buildAuthorizationUrl({
    provider,
    env: input.env,
    redirectUri: callbackUrl(origin, provider),
    state,
    codeChallenge: challenge,
    nonce,
  });

  logAuthEvent("oauth_started", { provider, link: linkUserId !== null }, "info");
  return { authorizationUrl, state, stateExpiresAt: expiresAt };
}

/**
 * Complete an OAuth authorization after the route handler has validated the
 * state cookie and atomically consumed the one-time state row.
 */
export async function completeAuth(input: CompleteAuthInput): Promise<CompleteAuthResult> {
  const provider = parseAuthProvider(input.consumed.provider);
  if (!provider) throw new AuthError("invalid_state", 400);

  const secret = requireAuthSecret(input.env);
  const origin = resolveRequestOrigin(input.requestUrl, input.env);
  const now = input.now ?? new Date();

  if (typeof input.code !== "string" || input.code.length === 0 || input.code.length > 4_096) {
    throw new AuthError("invalid_request", 400);
  }

  if (input.consumed.linkUserId) {
    if (!input.currentUserId || input.currentUserId !== input.consumed.linkUserId) {
      throw new AuthError("invalid_state", 400);
    }
  }

  const identity = await exchangeCode({
    provider,
    env: input.env,
    redirectUri: callbackUrl(origin, provider),
    code: input.code,
    codeVerifier: input.consumed.codeVerifier,
    nonce: input.consumed.nonce,
    fetchImpl: input.fetchImpl,
    jwks: input.jwks,
  });

  const decision = await resolveAccountDecision(
    input.db,
    identity,
    input.consumed.linkUserId,
  );

  if (decision.action === "create") {
    const subject = await hashRateLimitSubject(`create:${input.clientIp}`, secret);
    const limit = await enforceRateLimit({
      db: input.db,
      env: input.env,
      action: "create",
      subject,
      now,
    });
    if (!limit.allowed) throw new AuthError("rate_limited", 429, limit.retryAfter);
  }

  const applied = await applyAccountDecision(input.db, identity, decision, { now });
  const userRecord = await input.db.findUserById(applied.userId);
  if (!userRecord) throw new AuthError("unavailable", 503);
  const user: AuthUser = {
    id: userRecord.id,
    name: userRecord.name,
    username: userRecord.username,
    email: userRecord.email,
    image: userRecord.image,
  };

  if (input.currentSessionToken) {
    // Rotate the existing session on a successful link to prevent fixation.
    await revokeSession(input.db, input.currentSessionToken, now, secret).catch(() => undefined);
  }
  const session = await createSession(input.db, user.id, { now, secret });

  const event = applied.created
    ? "account_created"
    : applied.linked
      ? "account_linked"
      : "sign_in";
  logAuthEvent(event, { provider }, "info");

  return {
    user,
    session,
    redirectTo: input.consumed.redirectTo,
    created: applied.created,
    linked: applied.linked,
  };
}

export interface ConsumeStateInput {
  db: AppDb;
  env: AuthEnv;
  provider: unknown;
  state: unknown;
  stateCookie: string | null;
  now?: Date;
}

/**
 * Validate the double-submit state cookie and consume the D1 state row. This
 * runs before any provider token exchange, so replayed callbacks fail early.
 */
export async function consumeStateFromRequest(
  input: ConsumeStateInput,
): Promise<ConsumedOAuthState> {
  const provider = parseAuthProvider(input.provider);
  if (!provider) throw new AuthError("invalid_request", 400);
  if (typeof input.state !== "string" || input.state.length < 20 || input.state.length > 256) {
    throw new AuthError("invalid_state", 400);
  }
  if (!input.stateCookie) throw new AuthError("invalid_state", 400);

  if (!constantTimeEqual(input.stateCookie, input.state)) {
    throw new AuthError("invalid_state", 400);
  }

  const secret = requireAuthSecret(input.env);
  return consumeOAuthState(input.db, {
    state: input.state,
    provider,
    secret,
    now: input.now,
  });
}
