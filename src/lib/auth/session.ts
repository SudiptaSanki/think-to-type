import type { AppDb } from "@/lib/db";
import { pepperedHashHex, randomToken, sha256Hex } from "./crypto";
import { logAuthEvent } from "./log";
import type { AuthUser } from "@/types/auth";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Hard cap across all rotations in a session family (sliding TTL stops here). */
export const SESSION_ABSOLUTE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const SESSION_ROTATE_AFTER_MS = 24 * 60 * 60 * 1000;
const SESSION_TOUCH_AFTER_MS = 5 * 60 * 1000;
/**
 * A just-rotated token presented again within this window is treated as the
 * concurrent-rotation race (client retries with the fresh cookie), not theft.
 * Replay after the grace window revokes the whole family.
 */
const ROTATION_REUSE_GRACE_MS = 5 * 60 * 1000;

export interface CreatedSession {
  id: string;
  token: string;
  tokenHash: string;
  expiresAt: Date;
}

export interface ReadSession {
  user: AuthUser;
  /** Present only when the session was rotated and the cookie must be replaced. */
  token: string | null;
  expiresAt: Date;
  rotated: boolean;
}

export function isSessionActive(
  session: { expiresAt: Date; revokedAt?: Date | null; absoluteExpiresAt?: Date | null } | null | undefined,
  now = new Date(),
): boolean {
  if (!session || session.revokedAt || session.expiresAt.getTime() <= now.getTime()) return false;
  if (session.absoluteExpiresAt && session.absoluteExpiresAt.getTime() <= now.getTime()) return false;
  return true;
}

/**
 * Stored form of a session token. With a secret this is a peppered
 * HMAC-SHA-256 ("v2:..."); without one it falls back to the legacy plain
 * SHA-256 hex so older rows and secret-less tests keep working. Reads try
 * the peppered form first, then legacy, and upgrade legacy rows in place.
 */
export async function hashSessionToken(token: string, secret?: string | null): Promise<string> {
  if (secret) return `v2:${await pepperedHashHex(token, secret, "session-token-v1")}`;
  return sha256Hex(token);
}

export async function createSession(
  db: AppDb,
  userId: string,
  options: {
    now?: Date;
    expiresAt?: Date;
    secret?: string | null;
    familyId?: string | null;
    absoluteExpiresAt?: Date | null;
  } = {},
): Promise<CreatedSession> {
  const now = options.now ?? new Date();
  const absoluteExpiresAt =
    options.absoluteExpiresAt ?? new Date(now.getTime() + SESSION_ABSOLUTE_TTL_MS);
  const requestedExpiry = options.expiresAt ?? new Date(now.getTime() + SESSION_TTL_MS);
  const expiresAt =
    requestedExpiry.getTime() < absoluteExpiresAt.getTime() ? requestedExpiry : absoluteExpiresAt;
  const token = randomToken(32);
  const tokenHash = await hashSessionToken(token, options.secret);
  const row = await db.createSessionRow({
    tokenHash,
    userId,
    createdAt: now,
    lastUsedAt: now,
    expiresAt,
    familyId: options.familyId ?? null,
    absoluteExpiresAt,
  });
  if (Math.random() < 0.02) {
    await db
      .pruneExpiredSessions(new Date(now.getTime() - SESSION_TTL_MS))
      .catch(() => undefined);
  }
  return { id: row.id, token, tokenHash, expiresAt };
}

export interface ReadSessionResult {
  session: ReadSession | null;
  /** True when another concurrent request won the 24h rotation CAS race. */
  rotatedConcurrently: boolean;
  /**
   * True only when an already-rotated token was replayed after the grace
   * window (probable theft): the whole session family has been revoked.
   * Absent/false for ordinary expiry or explicit logout.
   */
  reuseDetected?: boolean;
}

/**
 * Resolve a raw cookie token to a user and report whether a missing session
 * was caused by a concurrent 24-hour rotation race rather than logout/expiry.
 */
export async function readSessionWithMeta(
  db: AppDb,
  rawToken: string | null,
  options: { now?: Date; rotate?: boolean; secret?: string | null } = {},
): Promise<ReadSessionResult> {
  if (!rawToken) return { session: null, rotatedConcurrently: false };
  const now = options.now ?? new Date();
  const shouldRotate = options.rotate ?? true;
  const secret = options.secret ?? undefined;

  const pepperedHash = secret ? await hashSessionToken(rawToken, secret) : null;
  const legacyHash = await sha256Hex(rawToken);
  let row = pepperedHash ? await db.findSessionWithUser(pepperedHash) : null;
  let matchedLegacy = false;
  if (!row) {
    row = await db.findSessionWithUser(legacyHash);
    matchedLegacy = Boolean(row);
  }
  if (!row) return { session: null, rotatedConcurrently: false };

  // Upgrade a legacy SHA-256 row to the peppered form on successful use.
  if (matchedLegacy && pepperedHash) {
    await db.updateSessionTokenHash(row.id, pepperedHash).catch(() => undefined);
    row = { ...row, tokenHash: pepperedHash };
  }

  if (row.revokedAt) {
    if (row.replacedById) {
      const sinceRotationMs = now.getTime() - row.revokedAt.getTime();
      if (sinceRotationMs > ROTATION_REUSE_GRACE_MS) {
        await db.revokeAllFamilySessions(row.familyId ?? row.id, now).catch(() => undefined);
        logAuthEvent("session_reuse_detected", {});
        return { session: null, rotatedConcurrently: false, reuseDetected: true };
      }
      // Within grace: a concurrent request is still completing the rotation.
      return { session: null, rotatedConcurrently: true };
    }
    return { session: null, rotatedConcurrently: false };
  }

  if (!isSessionActive(row, now)) {
    return { session: null, rotatedConcurrently: false };
  }

  if (shouldRotate && now.getTime() - row.createdAt.getTime() >= SESSION_ROTATE_AFTER_MS) {
    const absoluteExpiresAt =
      row.absoluteExpiresAt ?? new Date(row.createdAt.getTime() + SESSION_ABSOLUTE_TTL_MS);
    if (absoluteExpiresAt.getTime() <= now.getTime()) {
      return { session: null, rotatedConcurrently: false };
    }
    const next = await createSession(db, row.userId, {
      now,
      secret,
      familyId: row.familyId ?? row.id,
      absoluteExpiresAt,
    });
    const claimed = await db.revokeSessionForRotation(row.id, now, next.id);
    if (!claimed) {
      await db.revokeSessionById(next.id, now);
      return { session: null, rotatedConcurrently: true };
    }
    return {
      session: { user: row.user, token: next.token, expiresAt: next.expiresAt, rotated: true },
      rotatedConcurrently: false,
    };
  }

  if (now.getTime() - row.lastUsedAt.getTime() >= SESSION_TOUCH_AFTER_MS) {
    await db.touchSessionLastUsed(row.id, now).catch(() => undefined);
  }

  return {
    session: { user: row.user, token: null, expiresAt: row.expiresAt, rotated: false },
    rotatedConcurrently: false,
  };
}

/**
 * Resolve a raw cookie token to a user. Expired/revoked tokens return null.
 * Sessions older than 24 hours are rotated; the caller must apply the returned
 * token to the response cookie.
 */
export async function readSession(
  db: AppDb,
  rawToken: string | null,
  options: { now?: Date; rotate?: boolean; secret?: string | null } = {},
): Promise<ReadSession | null> {
  return (await readSessionWithMeta(db, rawToken, options)).session;
}

export async function revokeSession(
  db: AppDb,
  rawToken: string | null,
  now = new Date(),
  secret?: string | null,
): Promise<void> {
  if (!rawToken) return;
  if (secret) {
    await db.revokeSessionByTokenHash(await hashSessionToken(rawToken, secret), now);
  }
  await db.revokeSessionByTokenHash(await sha256Hex(rawToken), now);
}

export async function revokeAllSessions(
  db: AppDb,
  userId: string,
  now = new Date(),
): Promise<number> {
  return db.revokeAllUserSessions(userId, now);
}
