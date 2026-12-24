import { randomToken } from "@/lib/auth/crypto";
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
} from "./types";

const BADGES = ["SPEED_DEMON", "SNIPER", "CODE_HACKER"] as const;

function parseDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (typeof value === "number") return new Date(value);
  if (typeof value === "string") return new Date(value);
  return new Date(NaN);
}

function parseNullableDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  const parsed = parseDate(value);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    name: typeof row.name === "string" ? row.name : null,
    username: typeof row.username === "string" ? row.username : null,
    email: typeof row.email === "string" ? row.email : null,
    emailVerified: parseNullableDate(row.emailVerified),
    image: typeof row.image === "string" ? row.image : null,
  };
}

function mapOAuthState(row: Record<string, unknown>): OAuthStateRecord {
  return {
    stateHash: String(row.stateHash),
    provider: String(row.provider),
    encryptedPayload: String(row.encryptedPayload),
    redirectTo: String(row.redirectTo),
    linkUserId: typeof row.linkUserId === "string" ? row.linkUserId : null,
    createdAt: parseDate(row.createdAt),
    expiresAt: parseDate(row.expiresAt),
    consumedAt: parseNullableDate(row.consumedAt),
  };
}

function mapChallenge(row: Record<string, unknown>): TypingChallengeRecord {
  return {
    id: String(row.id),
    userId: String(row.userId),
    gameMode: String(row.gameMode),
    contentMode: String(row.contentMode),
    prompt: String(row.prompt),
    durationSeconds: Number(row.durationSeconds),
    createdAt: parseDate(row.createdAt),
    startedAt: parseNullableDate(row.startedAt),
    expiresAt: parseDate(row.expiresAt),
    consumedAt: parseNullableDate(row.consumedAt),
    idempotencyHash: typeof row.idempotencyHash === "string" ? row.idempotencyHash : null,
    resultHash: typeof row.resultHash === "string" ? row.resultHash : null,
  };
}

function mapScore(row: Record<string, unknown>): ScoreRecord {
  return {
    id: String(row.id),
    userId: String(row.userId),
    wpm: Number(row.wpm),
    accuracy: Number(row.accuracy),
    gameMode: String(row.gameMode),
    missedKeys: typeof row.missedKeys === "string" ? row.missedKeys : null,
    correctChars: row.correctChars === null || row.correctChars === undefined ? null : Number(row.correctChars),
    incorrectChars: row.incorrectChars === null || row.incorrectChars === undefined ? null : Number(row.incorrectChars),
    missedChars: row.missedChars === null || row.missedChars === undefined ? null : Number(row.missedChars),
    durationMs: row.durationMs === null || row.durationMs === undefined ? null : Number(row.durationMs),
    verified: Boolean(row.verified),
    challengeId: typeof row.challengeId === "string" ? row.challengeId : null,
    createdAt: parseDate(row.createdAt),
  };
}

function mapAchievement(row: Record<string, unknown>): AchievementRecord {
  return {
    id: String(row.id),
    userId: String(row.userId),
    badgeId: String(row.badgeId),
    unlockedAt: parseDate(row.unlockedAt),
  };
}

export function createD1Db(db: D1Database): AppDb {
  return {
    async findUserById(id) {
      const row = await db
        .prepare(`SELECT "id", "name", "username", "email", "emailVerified", "image" FROM "User" WHERE "id" = ? LIMIT 1`)
        .bind(id)
        .first<Record<string, unknown>>();
      return row ? mapUser(row) : null;
    },

    async findUserByEmail(email) {
      const row = await db
        .prepare(`SELECT "id", "name", "username", "email", "emailVerified", "image" FROM "User" WHERE "email" = ? LIMIT 1`)
        .bind(email)
        .first<Record<string, unknown>>();
      return row ? mapUser(row) : null;
    },

    async findUserByUsername(username) {
      const row = await db
        .prepare(`SELECT "id", "name", "username", "email", "emailVerified", "image" FROM "User" WHERE "username" = ? LIMIT 1`)
        .bind(username)
        .first<Record<string, unknown>>();
      return row ? mapUser(row) : null;
    },

    async createUser(input) {
      const id = input.id ?? randomToken(18);
      const emailVerified = input.emailVerified ? input.emailVerified.toISOString() : null;
      const row = await db
        .prepare(
          `INSERT INTO "User" ("id", "name", "username", "email", "emailVerified", "image")
           VALUES (?, ?, ?, ?, ?, ?)
           RETURNING "id", "name", "username", "email", "emailVerified", "image"`,
        )
        .bind(id, input.name ?? null, input.username ?? null, input.email, emailVerified, input.image ?? null)
        .first<Record<string, unknown>>();
      if (!row) throw new Error("Failed to insert user record.");
      return mapUser(row);
    },

    async updateUserUsername(userId, username) {
      const row = await db
        .prepare(
          `UPDATE "User" SET "username" = ? WHERE "id" = ?
           RETURNING "id", "name", "username", "email", "emailVerified", "image"`,
        )
        .bind(username, userId)
        .first<Record<string, unknown>>();
      if (!row) throw new Error("User not found.");
      return mapUser(row);
    },

    async setUserEmailIfEmpty(userId, email, verifiedAt) {
      await db
        .prepare(`UPDATE "User" SET "email" = ?, "emailVerified" = ? WHERE "id" = ? AND "email" IS NULL`)
        .bind(email, verifiedAt.toISOString(), userId)
        .run();
    },

    async deleteUser(userId) {
      await db.prepare(`DELETE FROM "User" WHERE "id" = ?`).bind(userId).run();
    },

    async countUsers() {
      const row = await db.prepare(`SELECT COUNT(*) AS count FROM "User"`).first<{ count: number | bigint }>();
      return Number(row?.count ?? 0);
    },

    async findAccountByProvider(provider, providerAccountId) {
      const row = await db
        .prepare(`SELECT "userId" FROM "Account" WHERE "provider" = ? AND "providerAccountId" = ? LIMIT 1`)
        .bind(provider, providerAccountId)
        .first<{ userId: string }>();
      return row ?? null;
    },

    async findAccountByUserProvider(userId, provider) {
      const row = await db
        .prepare(`SELECT "providerAccountId" FROM "Account" WHERE "userId" = ? AND "provider" = ? LIMIT 1`)
        .bind(userId, provider)
        .first<{ providerAccountId: string }>();
      return row ?? null;
    },

    async listUserProviders(userId) {
      const res = await db
        .prepare(`SELECT DISTINCT "provider" FROM "Account" WHERE "userId" = ?`)
        .bind(userId)
        .all<{ provider: string }>();
      return (res.results ?? []).map((entry) => entry.provider);
    },

    async createAccount(input) {
      const id = randomToken(18);
      await db
        .prepare(
          `INSERT INTO "Account" ("id", "userId", "type", "provider", "providerAccountId")
           VALUES (?, ?, ?, ?, ?)`,
        )
        .bind(id, input.userId, input.type, input.provider, input.providerAccountId)
        .run();
    },

    async createSessionRow(input) {
      const id = randomToken(18);
      await db
        .prepare(
          `INSERT INTO "AuthSession" ("id", "tokenHash", "userId", "createdAt", "lastUsedAt", "expiresAt", "familyId", "absoluteExpiresAt")
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          input.tokenHash,
          input.userId,
          input.createdAt.toISOString(),
          input.lastUsedAt.toISOString(),
          input.expiresAt.toISOString(),
          input.familyId ?? id,
          input.absoluteExpiresAt ? input.absoluteExpiresAt.toISOString() : null,
        )
        .run();
      return { id };
    },

    async findSessionWithUser(tokenHash) {
      const row = await db
        .prepare(
          `SELECT s."id", s."tokenHash", s."userId", s."createdAt", s."lastUsedAt", s."expiresAt", s."revokedAt", s."familyId", s."absoluteExpiresAt", s."replacedById",
                  u."id" AS "u_id", u."name" AS "u_name", u."username" AS "u_username",
                  u."email" AS "u_email", u."image" AS "u_image"
           FROM "AuthSession" s
           INNER JOIN "User" u ON u."id" = s."userId"
           WHERE s."tokenHash" = ?
           LIMIT 1`,
        )
        .bind(tokenHash)
        .first<Record<string, unknown>>();
      if (!row) return null;
      const result: AuthSessionWithUser = {
        id: String(row.id),
        tokenHash: String(row.tokenHash),
        userId: String(row.userId),
        createdAt: parseDate(row.createdAt),
        lastUsedAt: parseDate(row.lastUsedAt),
        expiresAt: parseDate(row.expiresAt),
        revokedAt: parseNullableDate(row.revokedAt),
        familyId: typeof row.familyId === "string" ? row.familyId : null,
        absoluteExpiresAt: parseNullableDate(row.absoluteExpiresAt),
        replacedById: typeof row.replacedById === "string" ? row.replacedById : null,
        user: {
          id: String(row.u_id),
          name: typeof row.u_name === "string" ? row.u_name : null,
          username: typeof row.u_username === "string" ? row.u_username : null,
          email: typeof row.u_email === "string" ? row.u_email : null,
          image: typeof row.u_image === "string" ? row.u_image : null,
        },
      };
      return result;
    },

    async revokeSessionIfActive(id, now) {
      const at = now.toISOString();
      const res = await db
        .prepare(
          `UPDATE "AuthSession"
           SET "revokedAt" = ?
           WHERE "id" = ? AND "revokedAt" IS NULL AND "expiresAt" > ?`,
        )
        .bind(at, id, at)
        .run();
      return Number(res.meta?.changes ?? 0) === 1;
    },

    async updateSessionTokenHash(id, tokenHash) {
      await db
        .prepare(`UPDATE "AuthSession" SET "tokenHash" = ? WHERE "id" = ?`)
        .bind(tokenHash, id)
        .run();
    },

    async revokeSessionForRotation(id, now, replacedById) {
      const at = now.toISOString();
      const res = await db
        .prepare(
          `UPDATE "AuthSession"
           SET "revokedAt" = ?, "replacedById" = ?
           WHERE "id" = ? AND "revokedAt" IS NULL AND "expiresAt" > ?`,
        )
        .bind(at, replacedById, id, at)
        .run();
      return Number(res.meta?.changes ?? 0) === 1;
    },

    async revokeAllFamilySessions(familyId, now) {
      const res = await db
        .prepare(
          `UPDATE "AuthSession" SET "revokedAt" = ? WHERE "familyId" = ? AND "revokedAt" IS NULL`,
        )
        .bind(now.toISOString(), familyId)
        .run();
      return Number(res.meta?.changes ?? 0);
    },

    async revokeSessionById(id, now) {
      await db
        .prepare(`UPDATE "AuthSession" SET "revokedAt" = ? WHERE "id" = ? AND "revokedAt" IS NULL`)
        .bind(now.toISOString(), id)
        .run();
    },

    async touchSessionLastUsed(id, now) {
      await db
        .prepare(`UPDATE "AuthSession" SET "lastUsedAt" = ? WHERE "id" = ?`)
        .bind(now.toISOString(), id)
        .run();
    },

    async revokeSessionByTokenHash(tokenHash, now) {
      await db
        .prepare(`UPDATE "AuthSession" SET "revokedAt" = ? WHERE "tokenHash" = ? AND "revokedAt" IS NULL`)
        .bind(now.toISOString(), tokenHash)
        .run();
    },

    async revokeAllUserSessions(userId, now) {
      const res = await db
        .prepare(`UPDATE "AuthSession" SET "revokedAt" = ? WHERE "userId" = ? AND "revokedAt" IS NULL`)
        .bind(now.toISOString(), userId)
        .run();
      return Number(res.meta?.changes ?? 0);
    },

    async pruneExpiredSessions(before) {
      await db.prepare(`DELETE FROM "AuthSession" WHERE "expiresAt" < ?`).bind(before.toISOString()).run();
    },

    async createOAuthStateRow(input) {
      await db
        .prepare(
          `INSERT INTO "OAuthState" ("stateHash", "provider", "encryptedPayload", "redirectTo", "linkUserId", "createdAt", "expiresAt")
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          input.stateHash,
          input.provider,
          input.encryptedPayload,
          input.redirectTo,
          input.linkUserId,
          input.createdAt.toISOString(),
          input.expiresAt.toISOString(),
        )
        .run();
    },

    async consumeOAuthStateRow(stateHash, provider, now) {
      const at = now.toISOString();
      const row = await db
        .prepare(
          `UPDATE "OAuthState"
           SET "consumedAt" = ?
           WHERE "stateHash" = ? AND "provider" = ? AND "consumedAt" IS NULL AND "expiresAt" > ?
           RETURNING "stateHash", "provider", "encryptedPayload", "redirectTo", "linkUserId", "createdAt", "expiresAt", "consumedAt"`,
        )
        .bind(at, stateHash, provider, at)
        .first<Record<string, unknown>>();
      return row ? mapOAuthState(row) : null;
    },

    async findOAuthStateByHash(stateHash) {
      const row = await db
        .prepare(
          `SELECT "stateHash", "provider", "encryptedPayload", "redirectTo", "linkUserId", "createdAt", "expiresAt", "consumedAt"
           FROM "OAuthState" WHERE "stateHash" = ? LIMIT 1`,
        )
        .bind(stateHash)
        .first<Record<string, unknown>>();
      return row ? mapOAuthState(row) : null;
    },

    async updateOAuthStateForProbe(stateHash, redirectTo, expiresAt) {
      const row = await db
        .prepare(
          `UPDATE "OAuthState" SET "redirectTo" = ?, "expiresAt" = ?
           WHERE "stateHash" = ?
           RETURNING "stateHash", "provider", "encryptedPayload", "redirectTo", "linkUserId", "createdAt", "expiresAt", "consumedAt"`,
        )
        .bind(redirectTo, expiresAt.toISOString(), stateHash)
        .first<Record<string, unknown>>();
      return row ? mapOAuthState(row) : null;
    },

    async deleteOAuthStateByHash(stateHash) {
      await db.prepare(`DELETE FROM "OAuthState" WHERE "stateHash" = ?`).bind(stateHash).run();
    },

    async pruneExpiredOAuthStates(before) {
      await db.prepare(`DELETE FROM "OAuthState" WHERE "expiresAt" < ?`).bind(before.toISOString()).run();
    },

    async incrementRateLimit(key, windowStart, expiresAt) {
      const row = await db
        .prepare(
          `INSERT INTO "AuthRateLimit" ("key", "windowStart", "count", "expiresAt")
           VALUES (?, ?, 1, ?)
           ON CONFLICT("key", "windowStart") DO UPDATE SET "count" = "count" + 1
           RETURNING "count"`,
        )
        .bind(key, windowStart.toISOString(), expiresAt.toISOString())
        .first<{ count: number | bigint }>();
      return Number(row?.count ?? 1);
    },

    async deleteRateLimitsByKey(key) {
      await db.prepare(`DELETE FROM "AuthRateLimit" WHERE "key" = ?`).bind(key).run();
    },

    async pruneExpiredRateLimits(before) {
      await db.prepare(`DELETE FROM "AuthRateLimit" WHERE "expiresAt" < ?`).bind(before.toISOString()).run();
    },

    async createTypingChallenge(input) {
      const row = await db
        .prepare(
          `INSERT INTO "TypingChallenge" (
             "id", "userId", "gameMode", "contentMode", "prompt", "durationSeconds", "createdAt", "expiresAt"
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           RETURNING *`,
        )
        .bind(
          input.id,
          input.userId,
          input.gameMode,
          input.contentMode,
          input.prompt,
          input.durationSeconds,
          input.createdAt.toISOString(),
          input.expiresAt.toISOString(),
        )
        .first<Record<string, unknown>>();
      if (!row) throw new Error("Failed to create typing challenge.");
      return mapChallenge(row);
    },

    async findTypingChallengeForUser(challengeId, userId) {
      const row = await db
        .prepare(`SELECT * FROM "TypingChallenge" WHERE "id" = ? AND "userId" = ? LIMIT 1`)
        .bind(challengeId, userId)
        .first<Record<string, unknown>>();
      return row ? mapChallenge(row) : null;
    },

    async findTypingChallengeById(challengeId) {
      const row = await db
        .prepare(`SELECT * FROM "TypingChallenge" WHERE "id" = ? LIMIT 1`)
        .bind(challengeId)
        .first<Record<string, unknown>>();
      return row ? mapChallenge(row) : null;
    },

    async markChallengeStartedIfUnstarted(challengeId, userId, now) {
      const at = now.toISOString();
      await db
        .prepare(
          `UPDATE "TypingChallenge"
           SET "startedAt" = ?
           WHERE "id" = ? AND "userId" = ? AND "startedAt" IS NULL AND "consumedAt" IS NULL AND "expiresAt" > ?`,
        )
        .bind(at, challengeId, userId, at)
        .run();
    },

    async pruneExpiredTypingChallenges(before) {
      await db
        .prepare(`DELETE FROM "TypingChallenge" WHERE "expiresAt" < ?`)
        .bind(before.toISOString())
        .run();
    },

    async findScoreByChallengeId(challengeId) {
      const row = await db
        .prepare(`SELECT * FROM "Score" WHERE "challengeId" = ? LIMIT 1`)
        .bind(challengeId)
        .first<Record<string, unknown>>();
      return row ? mapScore(row) : null;
    },

    async commitVerifiedScore(input: CommitVerifiedScoreInput) {
      const at = input.consumedAt.toISOString();
      const scoreId = randomToken(18);
      const update = db
        .prepare(
          `UPDATE "TypingChallenge"
           SET "consumedAt" = ?, "idempotencyHash" = ?, "resultHash" = ?
           WHERE "id" = ? AND "userId" = ? AND "consumedAt" IS NULL
             AND "startedAt" IS NOT NULL AND "expiresAt" > ?`,
        )
        .bind(at, input.idempotencyHash, input.resultHash, input.challengeId, input.userId, at);

      const insert = db
        .prepare(
          `INSERT INTO "Score" (
             "id", "userId", "wpm", "accuracy", "gameMode", "missedKeys",
             "correctChars", "incorrectChars", "missedChars", "durationMs",
             "verified", "challengeId", "createdAt"
           )
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?
           FROM "TypingChallenge" c
           WHERE c."id" = ? AND c."userId" = ? AND c."consumedAt" = ?
             AND c."idempotencyHash" = ? AND c."resultHash" = ?
             AND NOT EXISTS (SELECT 1 FROM "Score" s WHERE s."challengeId" = c."id")
           RETURNING "id"`,
        )
        .bind(
          scoreId,
          input.userId,
          input.score.wpm,
          input.score.accuracy,
          input.gameMode,
          input.score.missedKeys,
          input.score.correctChars,
          input.score.incorrectChars,
          input.score.missedChars,
          input.score.durationMs,
          input.challengeId,
          at,
          input.challengeId,
          input.userId,
          at,
          input.idempotencyHash,
          input.resultHash,
        );

      const badgeInputs = [
        { badge: BADGES[0], condition: `s."correctChars" >= 30 AND s."wpm" >= 100` },
        { badge: BADGES[1], condition: `s."correctChars" >= 30 AND s."accuracy" = 100` },
        { badge: BADGES[2], condition: `s."correctChars" >= 30 AND s."gameMode" = 'javascript' AND s."wpm" >= 80` },
      ];

      const batch = [update, insert];
      for (const { badge, condition } of badgeInputs) {
        batch.push(
          db
            .prepare(
              `INSERT INTO "Achievement" ("id", "userId", "badgeId", "unlockedAt")
               SELECT ?, s."userId", ?, ? FROM "Score" s
               WHERE s."challengeId" = ? AND s."userId" = ? AND ${condition}
                 AND NOT EXISTS (
                   SELECT 1 FROM "Achievement" a WHERE a."userId" = s."userId" AND a."badgeId" = ?
                 )
               ON CONFLICT("userId", "badgeId") DO NOTHING
               RETURNING "badgeId"`,
            )
            .bind(randomToken(18), badge, at, input.challengeId, input.userId, badge),
        );
      }

      const results = await db.batch(batch);
      const inserted = Number(results[1]?.meta?.changes ?? 0) === 1;
      const newAchievements = inserted
        ? results.slice(2).flatMap((result) =>
            Array.isArray(result.results)
              ? result.results.flatMap((row) => {
                  const badgeId = (row as { badgeId?: unknown }).badgeId;
                  return typeof badgeId === "string" ? [badgeId] : [];
                })
              : [],
          )
        : [];
      return { inserted, newAchievements };
    },

    async findUserScoreCursor(scoreId, userId) {
      const row = await db
        .prepare(`SELECT "id", "createdAt" FROM "Score" WHERE "id" = ? AND "userId" = ? LIMIT 1`)
        .bind(scoreId, userId)
        .first<{ id: string; createdAt: string }>();
      return row ? { id: row.id, createdAt: parseDate(row.createdAt) } : null;
    },

    async listUserScores(userId, limit, cursor) {
      if (cursor) {
        const cursorAt = cursor.createdAt.toISOString();
        const res = await db
          .prepare(
            `SELECT * FROM "Score"
             WHERE "userId" = ?
               AND ("createdAt" < ? OR ("createdAt" = ? AND "id" < ?))
             ORDER BY "createdAt" DESC, "id" DESC
             LIMIT ?`,
          )
          .bind(userId, cursorAt, cursorAt, cursor.id, limit)
          .all<Record<string, unknown>>();
        return (res.results ?? []).map(mapScore);
      }
      const res = await db
        .prepare(
          `SELECT * FROM "Score"
           WHERE "userId" = ?
           ORDER BY "createdAt" DESC, "id" DESC
           LIMIT ?`,
        )
        .bind(userId, limit)
        .all<Record<string, unknown>>();
      return (res.results ?? []).map(mapScore);
    },

    async getUserScoreSummary(userId) {
      const row = await db
        .prepare(
          `SELECT
             COUNT(*) AS "totalScores",
             COALESCE(SUM(CASE WHEN "verified" = 1 THEN 1 ELSE 0 END), 0) AS "verifiedScores",
             COALESCE(AVG("wpm"), 0) AS "avgWpm",
             COALESCE(AVG("accuracy"), 0) AS "avgAcc"
           FROM "Score"
           WHERE "userId" = ?`,
        )
        .bind(userId)
        .first<Record<string, unknown>>();
      return {
        totalScores: Number(row?.totalScores ?? 0),
        verifiedScores: Number(row?.verifiedScores ?? 0),
        averageWpm: Math.round(Number(row?.avgWpm ?? 0)),
        averageAccuracy: Math.round(Number(row?.avgAcc ?? 0)),
      };
    },

    async listUserAchievements(userId, limit = 50) {
      const res = await db
        .prepare(`SELECT * FROM "Achievement" WHERE "userId" = ? ORDER BY "unlockedAt" DESC LIMIT ?`)
        .bind(userId, limit)
        .all<Record<string, unknown>>();
      return (res.results ?? []).map(mapAchievement);
    },

    async getLeaderboardRows(gameMode, limit = 50) {
      const res = await db
        .prepare(
          `SELECT ranked."id", ranked."userId", ranked."username", ranked."wpm",
                  ranked."accuracy", ranked."gameMode", ranked."createdAt"
           FROM (
             SELECT s."id", s."userId", u."username", s."wpm", s."accuracy",
                    s."gameMode", s."createdAt",
                    ROW_NUMBER() OVER (
                      PARTITION BY s."userId"
                      ORDER BY s."wpm" DESC, s."accuracy" DESC, s."createdAt" ASC, s."id" ASC
                    ) AS user_rank
             FROM "Score" s
             INNER JOIN "User" u ON u."id" = s."userId"
             WHERE s."verified" = 1 AND u."username" IS NOT NULL
               AND (? IS NULL OR s."gameMode" = ?)
           ) ranked
           WHERE ranked.user_rank = 1
           ORDER BY ranked."wpm" DESC, ranked."accuracy" DESC,
                    ranked."createdAt" ASC, ranked."userId" ASC
           LIMIT ?`,
        )
        .bind(gameMode, gameMode, limit)
        .all<Record<string, unknown>>();
      return (res.results ?? []).map((row) => ({
        id: String(row.id),
        userId: String(row.userId),
        username: String(row.username),
        wpm: Number(row.wpm),
        accuracy: Number(row.accuracy),
        gameMode: String(row.gameMode),
        createdAt: parseDate(row.createdAt),
      } satisfies LeaderboardRow));
    },
  };
}
