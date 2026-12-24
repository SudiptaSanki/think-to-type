import type {
  AchievementRecord,
  AppDb,
  AuthSessionWithUser,
  CommitVerifiedScoreInput,
  LeaderboardRow,
  OAuthStateRecord,
  ScoreRecord,
  TypingChallengeRecord,
  UserRecord,
} from "@/lib/db";

export interface FakeAccountRow {
  id: string;
  userId: string;
  type: string;
  provider: string;
  providerAccountId: string;
}

export interface FakeAuthSessionRow {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  familyId: string | null;
  absoluteExpiresAt: Date | null;
  replacedById: string | null;
}

export interface FakeRateLimitRow {
  key: string;
  windowStart: Date;
  count: number;
  expiresAt: Date;
}

let counter = 0;
const nextId = (prefix: string) => `${prefix}_${++counter}`;

function uniqueError(): Error & { code: string } {
  return Object.assign(new Error("UNIQUE constraint failed"), { code: "P2002" });
}

/**
 * In-memory AppDb implementation used by Vitest unit tests to verify auth,
 * session rotation, OAuth state replay protection, rate limiting, and
 * typing score verification invariants.
 */
export class FakeDb implements AppDb {
  users: UserRecord[] = [];
  accounts: FakeAccountRow[] = [];
  authSessions: FakeAuthSessionRow[] = [];
  oauthStates: OAuthStateRecord[] = [];
  rateLimits: FakeRateLimitRow[] = [];
  typingChallenges: TypingChallengeRecord[] = [];
  scores: ScoreRecord[] = [];
  achievements: AchievementRecord[] = [];

  seedUser(overrides: Partial<UserRecord> = {}): UserRecord {
    const user: UserRecord = {
      id: overrides.id ?? nextId("user"),
      name: overrides.name ?? null,
      username: overrides.username ?? null,
      email: overrides.email ?? null,
      emailVerified: overrides.emailVerified ?? null,
      image: overrides.image ?? null,
    };
    this.users.push(user);
    return user;
  }

  asDb(): AppDb {
    return this;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.email === email) ?? null;
  }

  async findUserByUsername(username: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.username === username) ?? null;
  }

  async createUser(input: {
    id?: string;
    email: string | null;
    emailVerified?: Date | null;
    name?: string | null;
    image?: string | null;
    username?: string | null;
  }): Promise<UserRecord> {
    if (input.email && this.users.some((u) => u.email === input.email)) throw uniqueError();
    if (input.username && this.users.some((u) => u.username === input.username)) throw uniqueError();
    const user: UserRecord = {
      id: input.id ?? nextId("user"),
      email: input.email,
      emailVerified: input.emailVerified ?? null,
      name: input.name ?? null,
      image: input.image ?? null,
      username: input.username ?? null,
    };
    this.users.push(user);
    return user;
  }

  async updateUserUsername(userId: string, username: string): Promise<UserRecord> {
    if (this.users.some((u) => u.username === username && u.id !== userId)) throw uniqueError();
    const user = this.users.find((u) => u.id === userId);
    if (!user) throw new Error("User not found");
    user.username = username;
    return user;
  }

  async setUserEmailIfEmpty(userId: string, email: string, verifiedAt: Date): Promise<void> {
    const user = this.users.find((u) => u.id === userId && u.email === null);
    if (user) {
      user.email = email;
      user.emailVerified = verifiedAt;
    }
  }

  async deleteUser(userId: string): Promise<void> {
    this.users = this.users.filter((u) => u.id !== userId);
  }

  async countUsers(): Promise<number> {
    return this.users.length;
  }

  async findAccountByProvider(provider: string, providerAccountId: string): Promise<{ userId: string } | null> {
    const row = this.accounts.find(
      (a) => a.provider === provider && a.providerAccountId === providerAccountId,
    );
    return row ? { userId: row.userId } : null;
  }

  async findAccountByUserProvider(userId: string, provider: string): Promise<{ providerAccountId: string } | null> {
    const row = this.accounts.find((a) => a.userId === userId && a.provider === provider);
    return row ? { providerAccountId: row.providerAccountId } : null;
  }

  async listUserProviders(userId: string): Promise<string[]> {
    return [...new Set(this.accounts.filter((a) => a.userId === userId).map((a) => a.provider))];
  }

  async createAccount(input: {
    userId: string;
    type: string;
    provider: string;
    providerAccountId: string;
  }): Promise<void> {
    if (
      this.accounts.some(
        (a) => a.provider === input.provider && a.providerAccountId === input.providerAccountId,
      )
    ) {
      throw uniqueError();
    }
    if (this.accounts.some((a) => a.userId === input.userId && a.provider === input.provider)) {
      throw uniqueError();
    }
    this.accounts.push({
      id: nextId("account"),
      userId: input.userId,
      type: input.type,
      provider: input.provider,
      providerAccountId: input.providerAccountId,
    });
  }

  async createSessionRow(input: {
    tokenHash: string;
    userId: string;
    createdAt: Date;
    lastUsedAt: Date;
    expiresAt: Date;
    familyId?: string | null;
    absoluteExpiresAt?: Date | null;
  }): Promise<{ id: string }> {
    const session: FakeAuthSessionRow = {
      id: nextId("session"),
      tokenHash: input.tokenHash,
      userId: input.userId,
      createdAt: input.createdAt,
      lastUsedAt: input.lastUsedAt,
      expiresAt: input.expiresAt,
      revokedAt: null,
      familyId: input.familyId ?? null,
      absoluteExpiresAt: input.absoluteExpiresAt ?? null,
      replacedById: null,
    };
    session.familyId ??= session.id;
    this.authSessions.push(session);
    return { id: session.id };
  }

  async findSessionWithUser(tokenHash: string): Promise<AuthSessionWithUser | null> {
    const session = this.authSessions.find((s) => s.tokenHash === tokenHash);
    if (!session) return null;
    const user = this.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return {
      ...session,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        image: user.image,
      },
    };
  }

  async revokeSessionIfActive(id: string, now: Date): Promise<boolean> {
    const row = this.authSessions.find(
      (s) => s.id === id && s.revokedAt === null && s.expiresAt.getTime() > now.getTime(),
    );
    if (!row) return false;
    row.revokedAt = now;
    return true;
  }

  async updateSessionTokenHash(id: string, tokenHash: string): Promise<void> {
    const row = this.authSessions.find((s) => s.id === id);
    if (row) row.tokenHash = tokenHash;
  }

  async revokeSessionForRotation(id: string, now: Date, replacedById: string): Promise<boolean> {
    const row = this.authSessions.find(
      (s) => s.id === id && s.revokedAt === null && s.expiresAt.getTime() > now.getTime(),
    );
    if (!row) return false;
    row.revokedAt = now;
    row.replacedById = replacedById;
    return true;
  }

  async revokeAllFamilySessions(familyId: string, now: Date): Promise<number> {
    let count = 0;
    for (const s of this.authSessions) {
      if ((s.familyId ?? s.id) === familyId && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async revokeSessionById(id: string, now: Date): Promise<void> {
    const row = this.authSessions.find((s) => s.id === id && s.revokedAt === null);
    if (row) row.revokedAt = now;
  }

  async touchSessionLastUsed(id: string, now: Date): Promise<void> {
    const row = this.authSessions.find((s) => s.id === id);
    if (row) row.lastUsedAt = now;
  }

  async revokeSessionByTokenHash(tokenHash: string, now: Date): Promise<void> {
    const row = this.authSessions.find((s) => s.tokenHash === tokenHash && s.revokedAt === null);
    if (row) row.revokedAt = now;
  }

  async revokeAllUserSessions(userId: string, now: Date): Promise<number> {
    let count = 0;
    for (const s of this.authSessions) {
      if (s.userId === userId && s.revokedAt === null) {
        s.revokedAt = now;
        count += 1;
      }
    }
    return count;
  }

  async pruneExpiredSessions(before: Date): Promise<void> {
    this.authSessions = this.authSessions.filter((s) => s.expiresAt.getTime() >= before.getTime());
  }

  async createOAuthStateRow(input: {
    stateHash: string;
    provider: string;
    encryptedPayload: string;
    redirectTo: string;
    linkUserId: string | null;
    createdAt: Date;
    expiresAt: Date;
  }): Promise<void> {
    this.oauthStates.push({ ...input, consumedAt: null });
  }

  async consumeOAuthStateRow(stateHash: string, provider: string, now: Date): Promise<OAuthStateRecord | null> {
    const row = this.oauthStates.find(
      (entry) =>
        entry.stateHash === stateHash &&
        entry.provider === provider &&
        entry.consumedAt === null &&
        entry.expiresAt.getTime() > now.getTime(),
    );
    if (!row) return null;
    row.consumedAt = now;
    return { ...row };
  }

  async findOAuthStateByHash(stateHash: string): Promise<OAuthStateRecord | null> {
    return this.oauthStates.find((entry) => entry.stateHash === stateHash) ?? null;
  }

  async updateOAuthStateForProbe(
    stateHash: string,
    redirectTo: string,
    expiresAt: Date,
  ): Promise<OAuthStateRecord | null> {
    const row = this.oauthStates.find((entry) => entry.stateHash === stateHash);
    if (!row) return null;
    row.redirectTo = redirectTo;
    row.expiresAt = expiresAt;
    return row;
  }

  async deleteOAuthStateByHash(stateHash: string): Promise<void> {
    this.oauthStates = this.oauthStates.filter((entry) => entry.stateHash !== stateHash);
  }

  async pruneExpiredOAuthStates(before: Date): Promise<void> {
    this.oauthStates = this.oauthStates.filter((entry) => entry.expiresAt.getTime() >= before.getTime());
  }

  async incrementRateLimit(key: string, windowStart: Date, expiresAt: Date): Promise<number> {
    const existing = this.rateLimits.find(
      (row) => row.key === key && row.windowStart.getTime() === windowStart.getTime(),
    );
    if (existing) {
      existing.count += 1;
      return existing.count;
    }
    this.rateLimits.push({ key, windowStart, count: 1, expiresAt });
    return 1;
  }

  async deleteRateLimitsByKey(key: string): Promise<void> {
    this.rateLimits = this.rateLimits.filter((row) => row.key !== key);
  }

  async pruneExpiredRateLimits(before: Date): Promise<void> {
    this.rateLimits = this.rateLimits.filter((row) => row.expiresAt.getTime() >= before.getTime());
  }

  async createTypingChallenge(input: {
    id: string;
    userId: string;
    gameMode: string;
    contentMode: string;
    prompt: string;
    durationSeconds: number;
    createdAt: Date;
    expiresAt: Date;
  }): Promise<TypingChallengeRecord> {
    const record: TypingChallengeRecord = {
      ...input,
      startedAt: null,
      consumedAt: null,
      idempotencyHash: null,
      resultHash: null,
    };
    this.typingChallenges.push(record);
    return record;
  }

  async findTypingChallengeForUser(challengeId: string, userId: string): Promise<TypingChallengeRecord | null> {
    return this.typingChallenges.find((c) => c.id === challengeId && c.userId === userId) ?? null;
  }

  async findTypingChallengeById(challengeId: string): Promise<TypingChallengeRecord | null> {
    return this.typingChallenges.find((c) => c.id === challengeId) ?? null;
  }

  async markChallengeStartedIfUnstarted(challengeId: string, userId: string, now: Date): Promise<void> {
    const c = this.typingChallenges.find(
      (entry) =>
        entry.id === challengeId &&
        entry.userId === userId &&
        entry.startedAt === null &&
        entry.consumedAt === null &&
        entry.expiresAt.getTime() > now.getTime(),
    );
    if (c) c.startedAt = now;
  }

  async pruneExpiredTypingChallenges(before: Date): Promise<void> {
    this.typingChallenges = this.typingChallenges.filter(
      (c) => c.expiresAt.getTime() >= before.getTime(),
    );
  }

  async findScoreByChallengeId(challengeId: string): Promise<ScoreRecord | null> {
    return this.scores.find((s) => s.challengeId === challengeId) ?? null;
  }

  async commitVerifiedScore(input: CommitVerifiedScoreInput): Promise<{ inserted: boolean; newAchievements: string[] }> {
    const challenge = this.typingChallenges.find(
      (c) =>
        c.id === input.challengeId &&
        c.userId === input.userId &&
        c.consumedAt === null &&
        c.startedAt !== null &&
        c.expiresAt.getTime() > input.consumedAt.getTime(),
    );
    if (!challenge) return { inserted: false, newAchievements: [] };

    challenge.consumedAt = input.consumedAt;
    challenge.idempotencyHash = input.idempotencyHash;
    challenge.resultHash = input.resultHash;

    this.scores.push({
      id: nextId("score"),
      userId: input.userId,
      wpm: input.score.wpm,
      accuracy: input.score.accuracy,
      gameMode: input.gameMode,
      missedKeys: input.score.missedKeys,
      correctChars: input.score.correctChars,
      incorrectChars: input.score.incorrectChars,
      missedChars: input.score.missedChars,
      durationMs: input.score.durationMs,
      verified: true,
      challengeId: input.challengeId,
      createdAt: input.consumedAt,
    });

    const candidates =
      input.score.correctChars >= 30
        ? [
            ...(input.score.wpm >= 100 ? ["SPEED_DEMON"] : []),
            ...(input.score.accuracy === 100 ? ["SNIPER"] : []),
            ...(input.gameMode === "javascript" && input.score.wpm >= 80 ? ["CODE_HACKER"] : []),
          ]
        : [];
    const newAchievements: string[] = [];
    for (const badge of candidates) {
      if (!this.achievements.some((a) => a.userId === input.userId && a.badgeId === badge)) {
        this.achievements.push({
          id: nextId("ach"),
          userId: input.userId,
          badgeId: badge,
          unlockedAt: input.consumedAt,
        });
        newAchievements.push(badge);
      }
    }
    return { inserted: true, newAchievements };
  }

  async findUserScoreCursor(scoreId: string, userId: string): Promise<{ id: string; createdAt: Date } | null> {
    const row = this.scores.find((s) => s.id === scoreId && s.userId === userId);
    return row ? { id: row.id, createdAt: row.createdAt } : null;
  }

  async listUserScores(
    userId: string,
    limit: number,
    cursor: { id: string; createdAt: Date } | null,
  ): Promise<ScoreRecord[]> {
    return this.scores
      .filter((s) => {
        if (s.userId !== userId) return false;
        if (!cursor) return true;
        const t = s.createdAt.getTime();
        const ct = cursor.createdAt.getTime();
        return t < ct || (t === ct && s.id < cursor.id);
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice(0, limit);
  }

  async getUserScoreSummary(userId: string): Promise<{
    totalScores: number;
    verifiedScores: number;
    averageWpm: number;
    averageAccuracy: number;
  }> {
    const userScores = this.scores.filter((s) => s.userId === userId);
    const totalScores = userScores.length;
    const verifiedScores = userScores.filter((s) => s.verified).length;
    const averageWpm = totalScores
      ? Math.round(userScores.reduce((sum, s) => sum + s.wpm, 0) / totalScores)
      : 0;
    const averageAccuracy = totalScores
      ? Math.round(userScores.reduce((sum, s) => sum + s.accuracy, 0) / totalScores)
      : 0;
    return { totalScores, verifiedScores, averageWpm, averageAccuracy };
  }

  async listUserAchievements(userId: string, limit = 50): Promise<AchievementRecord[]> {
    return this.achievements
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.unlockedAt.getTime() - a.unlockedAt.getTime())
      .slice(0, limit);
  }

  async getLeaderboardRows(gameMode: string | null, limit = 50): Promise<LeaderboardRow[]> {
    const byUser = new Map<string, LeaderboardRow>();
    const eligible = this.scores.filter(
      (s) => s.verified && (gameMode === null || s.gameMode === gameMode),
    );
    for (const s of eligible) {
      const user = this.users.find((u) => u.id === s.userId);
      if (!user?.username) continue;
      const existing = byUser.get(s.userId);
      const better =
        !existing ||
        s.wpm > existing.wpm ||
        (s.wpm === existing.wpm && s.accuracy > existing.accuracy) ||
        (s.wpm === existing.wpm &&
          s.accuracy === existing.accuracy &&
          s.createdAt.getTime() < existing.createdAt.getTime());
      if (better) {
        byUser.set(s.userId, {
          id: s.id,
          userId: s.userId,
          username: user.username,
          wpm: s.wpm,
          accuracy: s.accuracy,
          gameMode: s.gameMode,
          createdAt: s.createdAt,
        });
      }
    }
    return [...byUser.values()]
      .sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy || a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit);
  }
}
