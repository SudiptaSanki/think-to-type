import type { AppDb } from "@/lib/db";
import { pepperedHashHex } from "./crypto";
import type { AuthEnv } from "./env";
import { AuthError } from "./errors";
import { logAuthEvent } from "./log";

export type RateLimitAction =
  | "init" | "callback" | "create" | "username" | "session" | "logout"
  | "challenge" | "score" | "profile" | "leaderboard" | "analytics";

export interface RateLimitPolicy {
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfter?: number;
  source: "edge" | "d1";
}

const DEFAULTS: Record<RateLimitAction, RateLimitPolicy> = {
  init: { limit: 10, windowSeconds: 60 },
  callback: { limit: 20, windowSeconds: 60 },
  create: { limit: 5, windowSeconds: 600 },
  username: { limit: 5, windowSeconds: 600 },
  session: { limit: 60, windowSeconds: 60 },
  logout: { limit: 10, windowSeconds: 60 },
  challenge: { limit: 12, windowSeconds: 60 },
  score: { limit: 12, windowSeconds: 60 },
  profile: { limit: 30, windowSeconds: 60 },
  leaderboard: { limit: 60, windowSeconds: 60 },
  analytics: { limit: 60, windowSeconds: 60 },
};

function positiveInt(value: string | undefined, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
}

export function getRateLimitPolicy(env: AuthEnv, action: RateLimitAction): RateLimitPolicy {
  const defaults = DEFAULTS[action];
  if (action === "init") {
    return {
      limit: positiveInt(env.AUTH_INIT_LIMIT, defaults.limit, 10_000),
      windowSeconds: positiveInt(env.AUTH_INIT_WINDOW, defaults.windowSeconds, 86_400),
    };
  }
  if (action === "callback") {
    return {
      limit: positiveInt(env.AUTH_CALLBACK_LIMIT, defaults.limit, 10_000),
      windowSeconds: positiveInt(env.AUTH_CALLBACK_WINDOW, defaults.windowSeconds, 86_400),
    };
  }
  if (action === "create") {
    return {
      limit: positiveInt(env.AUTH_CREATE_LIMIT, defaults.limit, 10_000),
      windowSeconds: positiveInt(env.AUTH_CREATE_WINDOW, defaults.windowSeconds, 86_400),
    };
  }
  if (action === "username") {
    return {
      limit: positiveInt(env.AUTH_USERNAME_LIMIT, defaults.limit, 10_000),
      windowSeconds: positiveInt(env.AUTH_USERNAME_WINDOW, defaults.windowSeconds, 86_400),
    };
  }
  if (action === "session") {
    return {
      limit: positiveInt(env.AUTH_SESSION_LIMIT, defaults.limit, 10_000),
      windowSeconds: positiveInt(env.AUTH_SESSION_WINDOW, defaults.windowSeconds, 86_400),
    };
  }
  if (action === "challenge") return { limit: positiveInt(env.AUTH_CHALLENGE_LIMIT, defaults.limit, 10_000), windowSeconds: positiveInt(env.AUTH_CHALLENGE_WINDOW, defaults.windowSeconds, 86_400) };
  if (action === "score") return { limit: positiveInt(env.AUTH_SCORE_LIMIT, defaults.limit, 10_000), windowSeconds: positiveInt(env.AUTH_SCORE_WINDOW, defaults.windowSeconds, 86_400) };
  if (action === "analytics") return { limit: positiveInt(env.AUTH_ANALYTICS_LIMIT, defaults.limit, 10_000), windowSeconds: positiveInt(env.AUTH_ANALYTICS_WINDOW, defaults.windowSeconds, 86_400) };
  if (action === "profile") return { limit: positiveInt(env.AUTH_PROFILE_LIMIT, defaults.limit, 10_000), windowSeconds: positiveInt(env.AUTH_PROFILE_WINDOW, defaults.windowSeconds, 86_400) };
  if (action === "leaderboard") return { limit: positiveInt(env.AUTH_LEADERBOARD_LIMIT, defaults.limit, 10_000), windowSeconds: positiveInt(env.AUTH_LEADERBOARD_WINDOW, defaults.windowSeconds, 86_400) };
  return {
    limit: positiveInt(env.AUTH_LOGOUT_LIMIT, defaults.limit, 10_000),
    windowSeconds: positiveInt(env.AUTH_LOGOUT_WINDOW, defaults.windowSeconds, 86_400),
  };
}

export function rateLimitWindowStart(nowMs: number, windowSeconds: number): Date {
  const windowMs = windowSeconds * 1000;
  return new Date(Math.floor(nowMs / windowMs) * windowMs);
}

export function rateLimitRetryAfter(
  nowMs: number,
  windowStart: Date,
  windowSeconds: number,
): number {
  const end = windowStart.getTime() + windowSeconds * 1000;
  return Math.max(1, Math.ceil((end - nowMs) / 1000));
}

export async function hashRateLimitSubject(value: string, secret: string): Promise<string> {
  // Domain-separated pepper: rate-limit keys are ephemeral (per-window rows),
  // so changing this derivation only resets the current window's counters.
  return pepperedHashHex(value, secret, "rate-limit-subject-v1");
}

export async function enforceRateLimitForSubjects(input: {
  db: AppDb;
  env: AuthEnv;
  action: RateLimitAction;
  subjects: readonly string[];
  secret: string;
  now?: Date;
}): Promise<RateLimitResult> {
  let result: RateLimitResult = { allowed: true, source: "d1" };
  for (const subject of new Set(input.subjects)) {
    const hashed = await hashRateLimitSubject(subject, input.secret);
    result = await enforceRateLimit({
      db: input.db,
      env: input.env,
      action: input.action,
      subject: hashed,
      now: input.now,
    });
    if (!result.allowed) return result;
  }
  return result;
}

/**
 * Edge binding first (cheap, per-location), then an atomic D1 upsert for a
 * durable application quota. The D1 query is skipped entirely when the edge
 * limiter rejects the request.
 */
export async function enforceRateLimit(input: {
  db: AppDb;
  env: AuthEnv;
  action: RateLimitAction;
  subject: string;
  now?: Date;
}): Promise<RateLimitResult> {
  const now = input.now ?? new Date();
  const policy = getRateLimitPolicy(input.env, input.action);
  const key = `${input.action}:${input.subject}`;

  if (input.env.AUTH_RATE_LIMITER) {
    try {
      const edge = await input.env.AUTH_RATE_LIMITER.limit({ key });
      if (!edge.success) {
        logAuthEvent("rate_limited", { source: "edge", action: input.action });
        return { allowed: false, retryAfter: 60, source: "edge" };
      }
    } catch {
      // A binding outage must not disable the durable D1 layer below.
      logAuthEvent("rate_limiter_binding_error", { action: input.action });
    }
  }

  const windowStart = rateLimitWindowStart(now.getTime(), policy.windowSeconds);
  const expiresAt = new Date(windowStart.getTime() + policy.windowSeconds * 2000);
  let count: number;
  try {
    count = await input.db.incrementRateLimit(key, windowStart, expiresAt);
  } catch {
    logAuthEvent("rate_limiter_d1_error", { action: input.action });
    throw new AuthError("unavailable", 503);
  }

  if (Math.random() < 0.02) {
    await input.db
      .pruneExpiredRateLimits(new Date(now.getTime() - 86_400_000))
      .catch(() => undefined);
  }

  if (count > policy.limit) {
    const retryAfter = rateLimitRetryAfter(now.getTime(), windowStart, policy.windowSeconds);
    logAuthEvent("rate_limited", { source: "d1", action: input.action, retryAfter });
    return { allowed: false, retryAfter, source: "d1" };
  }

  return { allowed: true, source: "d1" };
}
