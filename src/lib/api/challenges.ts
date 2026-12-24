import { randomToken } from "@/lib/auth/crypto";
import { requireAuthSecret } from "@/lib/auth/env";
import { AuthError } from "@/lib/auth/errors";
import { getClientIp, isSameOriginPost } from "@/lib/auth/http";
import { enforceRateLimitForSubjects } from "@/lib/auth/rate-limit";
import { getRequestAuth, type PagesBindings } from "@/lib/auth/request";
import { noStoreJson } from "@/lib/auth/responses";
import { readJsonBody } from "@/lib/http";
import { challengeStartFailure } from "@/lib/typing/challenge-policy";
import { createTypingPrompt } from "@/lib/typing/content";
import { TYPING_CONTENT_MODES, type TypingContentMode } from "@/content/word-sets";

const CONTENT_MODES = new Set<TypingContentMode>(TYPING_CONTENT_MODES);

export async function handleCreateChallenge(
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
    const auth = await getRequestAuth(request, bindings);
    const secret = requireAuthSecret(auth.env);
    const ipLimit = await enforceRateLimitForSubjects({
      db: auth.db,
      env: auth.env,
      action: "challenge",
      subjects: [`ip:${clientIp}`],
      secret,
    });
    if (!ipLimit.allowed) {
      return noStoreJson(
        { error: "Too many practice starts. Please wait and try again." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfter ?? 60), "Cache-Control": "no-store" } },
      );
    }
    if (!auth.user) return noStoreJson({ error: "Unauthorized" }, { status: 401 });
    const userLimit = await enforceRateLimitForSubjects({
      db: auth.db,
      env: auth.env,
      action: "challenge",
      subjects: [`user:${auth.user.id}`],
      secret,
    });
    if (!userLimit.allowed) {
      return noStoreJson(
        { error: "Too many practice starts. Please wait and try again." },
        { status: 429, headers: { "Retry-After": String(userLimit.retryAfter ?? 60), "Cache-Control": "no-store" } },
      );
    }

    const body = await readJsonBody(request, 2_048);
    if (!body.ok || typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
      return noStoreJson({ error: "Invalid challenge settings." }, { status: body.ok ? 400 : body.status });
    }
    const data = body.data as Record<string, unknown>;
    const mode = data.mode;
    const durationSeconds = data.durationSeconds;
    const punctuation = data.punctuation === true;
    const numbers = data.numbers === true;
    if (
      typeof mode !== "string" || !CONTENT_MODES.has(mode as TypingContentMode) ||
      typeof durationSeconds !== "number" || !Number.isInteger(durationSeconds) ||
      durationSeconds < 15 || durationSeconds > 120 || (punctuation && mode !== "english") ||
      (numbers && mode !== "english")
    ) {
      return noStoreJson({ error: "Invalid challenge settings." }, { status: 400 });
    }

    const user = await auth.db.findUserById(auth.user.id);
    if (!user?.username) {
      return noStoreJson({ error: "Claim a username before saving scores." }, { status: 403 });
    }

    const gameMode = mode === "english"
      ? punctuation && numbers ? "hard" : punctuation || numbers ? "medium" : "easy"
      : mode;
    const now = new Date();
    if (Math.random() < 0.02) {
      await auth.db.pruneExpiredTypingChallenges(now).catch(() => undefined);
    }
    const prompt = createTypingPrompt({ mode: mode as TypingContentMode, durationSeconds, punctuation, numbers });
    const challenge = await auth.db.createTypingChallenge({
      id: randomToken(32),
      userId: auth.user.id,
      gameMode,
      contentMode: mode,
      prompt,
      durationSeconds,
      createdAt: now,
      expiresAt: new Date(now.getTime() + durationSeconds * 1_000 + 5 * 60_000),
    });
    return noStoreJson({
      id: challenge.id,
      prompt: challenge.prompt,
      durationSeconds: challenge.durationSeconds,
      expiresAt: challenge.expiresAt,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return noStoreJson(
        { error: error.code === "rate_limited" ? "Too many practice starts." : "Service temporarily unavailable." },
        { status: error.status },
      );
    }
    console.error("Typing challenge creation failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ error: "Service temporarily unavailable." }, { status: 503 });
  }
}

export async function handleStartChallenge(
  request: Request,
  bindings: PagesBindings,
  challengeId: string,
): Promise<Response> {
  try {
    if (!isSameOriginPost(request, new URL(request.url).origin)) {
      return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
    }
    if (!/^[A-Za-z0-9_-]{43}$/.test(challengeId)) {
      return noStoreJson({ error: "Challenge not found." }, { status: 404 });
    }
    const clientIp = getClientIp(request);
    const auth = await getRequestAuth(request, bindings);
    if (!auth.user) return noStoreJson({ error: "Unauthorized" }, { status: 401 });
    const secret = requireAuthSecret(auth.env);
    const limit = await enforceRateLimitForSubjects({
      db: auth.db,
      env: auth.env,
      action: "challenge",
      subjects: [`ip:${clientIp}`, `user:${auth.user.id}`],
      secret,
    });
    if (!limit.allowed) {
      return noStoreJson(
        { error: "Too many practice requests." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter ?? 60), "Cache-Control": "no-store" } },
      );
    }

    const now = new Date();
    const challenge = await auth.db.findTypingChallengeForUser(challengeId, auth.user.id);
    if (!challenge) return noStoreJson({ error: "Challenge not found." }, { status: 404 });
    if (challengeStartFailure(challenge, now)) {
      return noStoreJson({ error: "Challenge expired. Start a new practice." }, { status: 409 });
    }
    if (!challenge.startedAt) {
      await auth.db.markChallengeStartedIfUnstarted(challenge.id, auth.user.id, now);
    }
    const started = await auth.db.findTypingChallengeForUser(challenge.id, auth.user.id);
    if (!started?.startedAt || started.consumedAt || started.expiresAt <= now) {
      return noStoreJson({ error: "Challenge expired. Start a new practice." }, { status: 409 });
    }
    return noStoreJson({ startedAt: started.startedAt });
  } catch (error) {
    if (error instanceof AuthError) {
      return noStoreJson({ error: "Service temporarily unavailable." }, { status: error.status });
    }
    console.error("Typing challenge start failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ error: "Service temporarily unavailable." }, { status: 503 });
  }
}
