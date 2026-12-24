import { createD1Db, type AppDb } from "@/lib/db";
import { AuthError } from "./errors";
import { getOptionalAuthSecret, resolvePagesEnv, type AuthEnv } from "./env";
import { isSecureContext, readSessionToken } from "./cookies";
import { readSessionWithMeta, type ReadSession } from "./session";
import type { AuthUser } from "@/types/auth";

export interface PagesBindings extends AuthEnv {
  DB?: D1Database;
}

export interface RequestAuth {
  env: AuthEnv;
  db: AppDb;
  user: AuthUser | null;
  rawToken: string | null;
  secure: boolean;
  session: ReadSession | null;
  rotatedConcurrently: boolean;
  /** True when a rotated token was replayed after the grace window (family revoked). */
  reuseDetected?: boolean;
}

export function requireD1Db(bindings: PagesBindings): AppDb {
  if (!bindings?.DB) {
    throw new AuthError("unavailable", 503);
  }
  return createD1Db(bindings.DB);
}

/**
 * Resolve the opaque session cookie for a request. Rotation is opt-in because
 * only the session endpoint and OAuth callback mutate cookies cleanly.
 */
export async function getRequestAuth(
  request: Request,
  bindings: PagesBindings,
  options: { rotate?: boolean } = {},
): Promise<RequestAuth> {
  const env = resolvePagesEnv(bindings);
  const db = requireD1Db(bindings);
  const secure = isSecureContext(request, env);
  const rawToken = readSessionToken(request.headers.get("cookie"), secure);
  if (!rawToken) {
    return { env, db, user: null, rawToken: null, secure, session: null, rotatedConcurrently: false };
  }

  const lookup = await readSessionWithMeta(db, rawToken, {
    rotate: options.rotate ?? false,
    secret: getOptionalAuthSecret(env),
  });
  return {
    env,
    db,
    user: lookup.session?.user ?? null,
    rawToken,
    secure,
    session: lookup.session,
    rotatedConcurrently: lookup.rotatedConcurrently,
    reuseDetected: lookup.reuseDetected ?? false,
  };
}
