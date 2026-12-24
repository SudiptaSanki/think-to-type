import { requireAuthSecret, resolvePagesEnv } from "@/lib/auth/env";
import { getClientIp, isSameOriginPost } from "@/lib/auth/http";
import { enforceRateLimitForSubjects } from "@/lib/auth/rate-limit";
import { requireD1Db, type PagesBindings } from "@/lib/auth/request";
import { applyApiSecurityHeaders, authEnvOrigin, noStoreJson } from "@/lib/auth/responses";
import { readJsonBody } from "@/lib/http";

export const ALLOWED_TELEMETRY_EVENTS = new Set([
  "session_start",
  "session_dwell",
  "test_start",
  "test_complete",
  "lesson_complete",
  "game_start",
  "mode_select",
  "theme_toggle",
  "sound_toggle",
]);

const ALLOWED_DIMENSION_PATTERN = /^[a-z0-9:_-]{1,32}$/;
const MAX_DURATION_MS = 4 * 60 * 60 * 1000; // 4 hours cap per session dwell ping
const MAX_BODY_BYTES = 512;

/**
 * Per-event dimension allowlists matching the values the client actually
 * emits (src/lib/analytics/client.ts and its call sites). Anything else is
 * rejected so a caller cannot mint unbounded DailyTelemetry rows by
 * inventing dimension strings. "none" (field omitted) is always allowed.
 */
const CONTENT_MODES = new Set(["english", "javascript", "python", "html"]);

function isModeKeyDimension(dimension: string): boolean {
  const parts = dimension.split(":");
  // quote:english and zen:<content-mode> are the two-part mode keys.
  if (parts[0] === "quote") return parts.length === 2 && parts[1] === "english";
  if (parts[0] === "zen") return parts.length === 2 && CONTENT_MODES.has(parts[1]);
  if (parts.length !== 3 || !CONTENT_MODES.has(parts[2])) return false;
  if (parts[0] !== "time" && parts[0] !== "words") return false;
  const amount = Number(parts[1]);
  if (!Number.isInteger(amount)) return false;
  // time: targetDuration is clamped to 15..120s client-side; words: sane counts only.
  return parts[0] === "time" ? amount >= 15 && amount <= 120 : amount >= 1 && amount <= 999;
}

const EVENT_DIMENSIONS: Record<string, readonly string[] | ((d: string) => boolean)> = {
  session_start: ["new", "returning"],
  session_dwell: ["under30s", "30to120s", "2to10m", "over10m"],
  test_start: (d) => isModeKeyDimension(d),
  test_complete: (d) => isModeKeyDimension(d),
  lesson_complete: ["lesson", "story"],
  game_start: ["typing-ninja", "word-race", "asteroid-defense", "word-puzzle", "number-game"],
  mode_select: ["time", "words", "quote", "zen", "english", "javascript", "python", "html"],
  theme_toggle: ["light", "dark", "system"],
  sound_toggle: ["tactile", "soft", "typewriter", "off"],
};

function isDimensionAllowedForEvent(eventName: string, dimension: string): boolean {
  if (dimension === "none") return true;
  const allowed = EVENT_DIMENSIONS[eventName];
  if (!allowed) return false;
  return typeof allowed === "function" ? allowed(dimension) : allowed.includes(dimension);
}

export function sanitizeTelemetryPayload(raw: unknown): {
  eventName: string;
  dimension: string;
  durationMs: number;
} | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const eventName = obj.event;
  if (typeof eventName !== "string" || !ALLOWED_TELEMETRY_EVENTS.has(eventName)) return null;

  const dimensionRaw = typeof obj.dimension === "string" ? obj.dimension.trim().toLowerCase() : "none";
  const dimension = dimensionRaw.length === 0 ? "none" : dimensionRaw;
  if (!ALLOWED_DIMENSION_PATTERN.test(dimension)) return null;
  if (!isDimensionAllowedForEvent(eventName, dimension)) return null;

  let durationMs = 0;
  if (obj.durationMs !== undefined) {
    if (typeof obj.durationMs !== "number" || !Number.isFinite(obj.durationMs) || obj.durationMs < 0) {
      return null;
    }
    durationMs = Math.min(MAX_DURATION_MS, Math.round(obj.durationMs));
  }

  return { eventName, dimension, durationMs };
}

export async function handleAnalyticsEvent(
  request: Request,
  bindings: PagesBindings,
): Promise<Response> {
  const env = resolvePagesEnv(bindings);
  const canonicalOrigin = authEnvOrigin(env) ?? new URL(request.url).origin;
  if (!isSameOriginPost(request, canonicalOrigin)) {
    return noStoreJson({ error: "Cross-origin request rejected." }, { status: 403 });
  }

  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return noStoreJson({ error: "Unsupported content type." }, { status: 415 });
  }

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return noStoreJson({ error: "Invalid telemetry payload." }, { status: body.status });
  }

  const clean = sanitizeTelemetryPayload(body.data);
  if (!clean) {
    return noStoreJson({ error: "Invalid telemetry event." }, { status: 400 });
  }

  if (!bindings?.DB) {
    const headers = new Headers({ "Cache-Control": "no-store" });
    applyApiSecurityHeaders(headers);
    return new Response(null, { status: 204, headers });
  }

  try {
    // Fail closed: without a secret or a client IP there is no safe way to
    // throttle, so telemetry writes are rejected instead of left unthrottled.
    const secret = requireAuthSecret(env);
    const db = requireD1Db(bindings);
    const clientIp = getClientIp(request);
    const limit = await enforceRateLimitForSubjects({
      db,
      env,
      action: "analytics",
      subjects: [`ip:${clientIp}`],
      secret,
    });
    if (!limit.allowed) {
      return noStoreJson(
        { error: "Too many telemetry events." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter ?? 60) } },
      );
    }

    const day = new Date().toISOString().slice(0, 10);
    await bindings.DB
      .prepare(
        `INSERT INTO "DailyTelemetry" ("day", "eventName", "dimension", "count", "totalDurationMs")
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT("day", "eventName", "dimension")
         DO UPDATE SET
           "count" = "count" + 1,
           "totalDurationMs" = "totalDurationMs" + excluded."totalDurationMs"`,
      )
      .bind(day, clean.eventName, clean.dimension, clean.durationMs)
      .run();
    return noStoreJson({ ok: true }, { status: 202 });
  } catch (error) {
    console.error("Analytics event handling failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ error: "Telemetry unavailable." }, { status: 503 });
  }
}
