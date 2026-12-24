import { pepperedHashHex } from "@/lib/auth/crypto";
import { requireAuthSecret, resolvePagesEnv } from "@/lib/auth/env";
import { AuthError } from "@/lib/auth/errors";
import { getClientIp, isSameOriginPost } from "@/lib/auth/http";
import { enforceRateLimitForSubjects } from "@/lib/auth/rate-limit";
import { getRequestAuth, requireD1Db, type PagesBindings } from "@/lib/auth/request";
import { noStoreJson } from "@/lib/auth/responses";
import { readJsonBody } from "@/lib/http";
import { getLeaderboardRows } from "@/lib/typing/leaderboard";
import { commitVerifiedScore } from "@/lib/typing/score-commit";
import { calculateTypingScore } from "@/lib/typing/scoring";

const GAME_MODES = new Set([
  "all", "practice", "easy", "medium", "hard", "javascript", "python", "html",
  "typing-ninja", "word-race", "word-puzzle", "number-game", "asteroid-defense",
]);
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{16,128}$/;

function errorResponse(error: unknown): Response {
  if (error instanceof AuthError) {
    return noStoreJson(
      { error: "Service temporarily unavailable." },
      {
        status: error.status,
        headers: error.retryAfter ? { "Retry-After": String(error.retryAfter) } : undefined,
      },
    );
  }
  console.error("Score operation failed:", error instanceof Error ? error.name : "unknown");
  return noStoreJson({ error: "Service temporarily unavailable." }, { status: 503 });
}

export async function handleSubmitScore(
  request: Request,
  bindings: PagesBindings,
): Promise<Response> {
  try {
    if (!isSameOriginPost(request, new URL(request.url).origin)) {
      return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
    }
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
      return noStoreJson({ error: "JSON content type required." }, { status: 415 });
    }

    const clientIp = getClientIp(request);
    const env = resolvePagesEnv(bindings);
    const secret = requireAuthSecret(env);
    const db = requireD1Db(bindings);
    const ipLimit = await enforceRateLimitForSubjects({
      db,
      env,
      action: "score",
      subjects: [`ip:${clientIp}`],
      secret,
    });
    if (!ipLimit.allowed) {
      return noStoreJson(
        { error: "Too many score submissions. Please wait." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfter ?? 60), "Cache-Control": "no-store" } },
      );
    }

    const auth = await getRequestAuth(request, bindings);
    if (!auth.user) return noStoreJson({ error: "Unauthorized" }, { status: 401 });
    const userLimit = await enforceRateLimitForSubjects({
      db,
      env,
      action: "score",
      subjects: [`user:${auth.user.id}`],
      secret,
    });
    if (!userLimit.allowed) {
      return noStoreJson(
        { error: "Too many score submissions. Please wait." },
        { status: 429, headers: { "Retry-After": String(userLimit.retryAfter ?? 60), "Cache-Control": "no-store" } },
      );
    }

    const body = await readJsonBody(request, 12_000);
    if (!body.ok || typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
      return noStoreJson({ error: "Invalid score submission." }, { status: body.ok ? 400 : body.status });
    }
    const data = body.data as Record<string, unknown>;
    const allowedKeys = new Set(["challengeId", "typedText", "idempotencyKey"]);
    if (Object.keys(data).some((key) => !allowedKeys.has(key))) {
      return noStoreJson({ error: "Only a challenge result may be submitted." }, { status: 400 });
    }
    const { challengeId, typedText, idempotencyKey } = data;
    if (
      typeof challengeId !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(challengeId) ||
      typeof typedText !== "string" || typedText.length === 0 || typedText.length > 8_000 ||
      typeof idempotencyKey !== "string" || !IDEMPOTENCY_KEY.test(idempotencyKey)
    ) {
      return noStoreJson({ error: "Invalid score submission." }, { status: 400 });
    }

    const [user, challenge] = await Promise.all([
      db.findUserById(auth.user.id),
      db.findTypingChallengeForUser(challengeId, auth.user.id),
    ]);
    if (!challenge) return noStoreJson({ error: "Challenge not found." }, { status: 404 });
    if (!user?.username) return noStoreJson({ error: "Claim a username before saving scores." }, { status: 403 });

    const idempotencyHash = await pepperedHashHex(
      `idempotency:${auth.user.id}:${challengeId}:${idempotencyKey}`,
      secret,
      "score-integrity-v1",
    );
    const resultHash = await pepperedHashHex(
      `typing-score:v1:${challengeId}:${typedText}`,
      secret,
      "score-integrity-v1",
    );
    if (challenge.consumedAt) {
      if (challenge.idempotencyHash !== idempotencyHash || challenge.resultHash !== resultHash) {
        return noStoreJson({ error: "This challenge has already been submitted." }, { status: 409 });
      }
      const saved = await db.findScoreByChallengeId(challengeId);
      if (!saved?.verified) return noStoreJson({ error: "Score result is unavailable." }, { status: 503 });
      return noStoreJson({
        success: true,
        idempotent: true,
        scoreId: saved.id,
        score: {
          wpm: saved.wpm,
          accuracy: saved.accuracy,
          correctChars: saved.correctChars,
          incorrectChars: saved.incorrectChars,
          missedChars: saved.missedChars,
          durationMs: saved.durationMs,
        },
        newAchievements: [],
      });
    }

    const now = new Date();
    if (!challenge.startedAt || challenge.expiresAt <= now) {
      return noStoreJson({ error: "Challenge expired or not started." }, { status: 409 });
    }
    const durationMs = now.getTime() - challenge.startedAt.getTime();
    const score = calculateTypingScore({
      prompt: challenge.prompt,
      typedText,
      durationMs,
      maxDurationSeconds: challenge.durationSeconds,
    });
    if (!score) {
      return noStoreJson(
        { error: "Typing result does not match valid challenge timing or content." },
        { status: 400 },
      );
    }

    const committed = await commitVerifiedScore(db, {
      userId: auth.user.id,
      challengeId,
      gameMode: challenge.gameMode,
      score,
      consumedAt: now,
      idempotencyHash,
      resultHash,
    });
    if (!committed.inserted) {
      const [current, saved] = await Promise.all([
        db.findTypingChallengeById(challengeId),
        db.findScoreByChallengeId(challengeId),
      ]);
      if (
        current?.userId === auth.user.id &&
        current.idempotencyHash === idempotencyHash &&
        current.resultHash === resultHash &&
        saved?.verified
      ) {
        return noStoreJson({
          success: true,
          idempotent: true,
          scoreId: saved.id,
          score: {
            wpm: saved.wpm,
            accuracy: saved.accuracy,
            correctChars: saved.correctChars,
            incorrectChars: saved.incorrectChars,
            missedChars: saved.missedChars,
            durationMs: saved.durationMs,
          },
          newAchievements: [],
        });
      }
      return noStoreJson({ error: "This challenge has already been submitted or expired." }, { status: 409 });
    }

    const saved = await db.findScoreByChallengeId(challengeId);
    return noStoreJson({
      success: true,
      scoreId: saved?.id,
      score: {
        wpm: score.wpm,
        accuracy: score.accuracy,
        correctChars: score.correctChars,
        incorrectChars: score.incorrectChars,
        missedChars: score.missedChars,
        durationMs: score.durationMs,
      },
      newAchievements: committed.newAchievements,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleGetLeaderboard(
  request: Request,
  bindings: PagesBindings,
): Promise<Response> {
  try {
    const clientIp = getClientIp(request);
    const env = resolvePagesEnv(bindings);
    const secret = requireAuthSecret(env);
    const db = requireD1Db(bindings);
    const rateLimit = await enforceRateLimitForSubjects({
      db,
      env,
      action: "leaderboard",
      subjects: [`ip:${clientIp}`],
      secret,
    });
    if (!rateLimit.allowed) {
      return noStoreJson(
        { error: "Too many leaderboard requests." },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfter ?? 60), "Cache-Control": "no-store" } },
      );
    }

    const { searchParams } = new URL(request.url);
    const gameMode = searchParams.get("gameMode") ?? "easy";
    const limitValue = searchParams.get("limit");
    const pageLimit = limitValue === null ? 50 : /^\d{1,2}$/.test(limitValue) ? Number(limitValue) : 0;
    const hasUnknownParameter = [...searchParams.keys()].some((key) => key !== "gameMode" && key !== "limit");
    if (!GAME_MODES.has(gameMode) || pageLimit < 1 || pageLimit > 50 || hasUnknownParameter) {
      return noStoreJson({ error: "Invalid leaderboard query." }, { status: 400 });
    }

    const rows = await getLeaderboardRows(db, gameMode === "all" ? null : gameMode, pageLimit);
    const scores = rows.map((row) => ({
      wpm: row.wpm,
      accuracy: row.accuracy,
      gameMode: row.gameMode,
      createdAt: row.createdAt,
      user: { username: row.username },
    }));
    return noStoreJson({ scores });
  } catch (error) {
    return errorResponse(error);
  }
}
