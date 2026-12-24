import type { AuthProvider, AuthUser } from "@/types/auth";
import type { AuthoritativeTypingScore } from "@/lib/typing/scoring";

export interface UserRecord extends AuthUser {
  emailVerified: Date | null;
}

export interface AccountRecord {
  id: string;
  userId: string;
  type: string;
  provider: string;
  providerAccountId: string;
}

export interface AuthSessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  /** Rotation family identifier (first session id in the chain). Null on pre-0006 rows. */
  familyId: string | null;
  /** Hard lifetime cap across rotations. Null on pre-0006 rows. */
  absoluteExpiresAt: Date | null;
  /** Session id that replaced this one during rotation, if any. Null otherwise. */
  replacedById: string | null;
}

export interface AuthSessionWithUser extends AuthSessionRecord {
  user: AuthUser;
}

export interface OAuthStateRecord {
  stateHash: string;
  provider: string;
  encryptedPayload: string;
  redirectTo: string;
  linkUserId: string | null;
  createdAt: Date;
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface TypingChallengeRecord {
  id: string;
  userId: string;
  gameMode: string;
  contentMode: string;
  prompt: string;
  durationSeconds: number;
  createdAt: Date;
  startedAt: Date | null;
  expiresAt: Date;
  consumedAt: Date | null;
  idempotencyHash: string | null;
  resultHash: string | null;
}

export interface ScoreRecord {
  id: string;
  userId: string;
  wpm: number;
  accuracy: number;
  gameMode: string;
  missedKeys: string | null;
  correctChars: number | null;
  incorrectChars: number | null;
  missedChars: number | null;
  durationMs: number | null;
  verified: boolean;
  challengeId: string | null;
  createdAt: Date;
}

export interface AchievementRecord {
  id: string;
  userId: string;
  badgeId: string;
  unlockedAt: Date;
}

export interface LeaderboardRow {
  id: string;
  userId: string;
  username: string;
  wpm: number;
  accuracy: number;
  gameMode: string;
  createdAt: Date;
}

export interface CommitVerifiedScoreInput {
  userId: string;
  challengeId: string;
  gameMode: string;
  score: AuthoritativeTypingScore;
  consumedAt: Date;
  idempotencyHash: string;
  resultHash: string;
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && (error as { code?: unknown }).code === "P2002") return true;
  if (error instanceof Error) {
    return /UNIQUE constraint failed|SQLITE_CONSTRAINT_UNIQUE/i.test(error.message);
  }
  return false;
}

/**
 * Lightweight persistence contract shared by Cloudflare D1 in production
 * and the in-memory store used in Vitest unit tests.
 */
export interface AppDb {
  findUserById(id: string): Promise<UserRecord | null>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserByUsername(username: string): Promise<UserRecord | null>;
  createUser(input: {
    id?: string;
    email: string | null;
    emailVerified?: Date | null;
    name?: string | null;
    image?: string | null;
    username?: string | null;
  }): Promise<UserRecord>;
  updateUserUsername(userId: string, username: string): Promise<UserRecord>;
  setUserEmailIfEmpty(userId: string, email: string, verifiedAt: Date): Promise<void>;
  deleteUser(userId: string): Promise<void>;
  countUsers(): Promise<number>;

  findAccountByProvider(provider: AuthProvider | string, providerAccountId: string): Promise<{ userId: string } | null>;
  findAccountByUserProvider(userId: string, provider: AuthProvider | string): Promise<{ providerAccountId: string } | null>;
  listUserProviders(userId: string): Promise<string[]>;
  createAccount(input: {
    userId: string;
    type: string;
    provider: string;
    providerAccountId: string;
  }): Promise<void>;

  createSessionRow(input: {
    tokenHash: string;
    userId: string;
    createdAt: Date;
    lastUsedAt: Date;
    expiresAt: Date;
    familyId?: string | null;
    absoluteExpiresAt?: Date | null;
  }): Promise<{ id: string }>;
  findSessionWithUser(tokenHash: string): Promise<AuthSessionWithUser | null>;
  updateSessionTokenHash(id: string, tokenHash: string): Promise<void>;
  revokeSessionIfActive(id: string, now: Date): Promise<boolean>;
  revokeSessionForRotation(id: string, now: Date, replacedById: string): Promise<boolean>;
  revokeAllFamilySessions(familyId: string, now: Date): Promise<number>;
  revokeSessionById(id: string, now: Date): Promise<void>;
  touchSessionLastUsed(id: string, now: Date): Promise<void>;
  revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<void>;
  revokeAllUserSessions(userId: string, now: Date): Promise<number>;
  pruneExpiredSessions(before: Date): Promise<void>;

  createOAuthStateRow(input: {
    stateHash: string;
    provider: string;
    encryptedPayload: string;
    redirectTo: string;
    linkUserId: string | null;
    createdAt: Date;
    expiresAt: Date;
  }): Promise<void>;
  consumeOAuthStateRow(
    stateHash: string,
    provider: string,
    now: Date,
  ): Promise<OAuthStateRecord | null>;
  findOAuthStateByHash(stateHash: string): Promise<OAuthStateRecord | null>;
  updateOAuthStateForProbe(stateHash: string, redirectTo: string, expiresAt: Date): Promise<OAuthStateRecord | null>;
  deleteOAuthStateByHash(stateHash: string): Promise<void>;
  pruneExpiredOAuthStates(before: Date): Promise<void>;

  incrementRateLimit(key: string, windowStart: Date, expiresAt: Date): Promise<number>;
  deleteRateLimitsByKey(key: string): Promise<void>;
  pruneExpiredRateLimits(before: Date): Promise<void>;

  createTypingChallenge(input: {
    id: string;
    userId: string;
    gameMode: string;
    contentMode: string;
    prompt: string;
    durationSeconds: number;
    createdAt: Date;
    expiresAt: Date;
  }): Promise<TypingChallengeRecord>;
  findTypingChallengeForUser(challengeId: string, userId: string): Promise<TypingChallengeRecord | null>;
  findTypingChallengeById(challengeId: string): Promise<TypingChallengeRecord | null>;
  markChallengeStartedIfUnstarted(challengeId: string, userId: string, now: Date): Promise<void>;
  pruneExpiredTypingChallenges(before: Date): Promise<void>;

  findScoreByChallengeId(challengeId: string): Promise<ScoreRecord | null>;
  commitVerifiedScore(input: CommitVerifiedScoreInput): Promise<{ inserted: boolean; newAchievements: string[] }>;
  findUserScoreCursor(scoreId: string, userId: string): Promise<{ id: string; createdAt: Date } | null>;
  listUserScores(userId: string, limit: number, cursor: { id: string; createdAt: Date } | null): Promise<ScoreRecord[]>;
  getUserScoreSummary(userId: string): Promise<{
    totalScores: number;
    verifiedScores: number;
    averageWpm: number;
    averageAccuracy: number;
  }>;
  listUserAchievements(userId: string, limit?: number): Promise<AchievementRecord[]>;
  getLeaderboardRows(gameMode: string | null, limit?: number): Promise<LeaderboardRow[]>;
}
