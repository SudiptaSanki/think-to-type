import { describe, expect, it } from "vitest";
import { handleAnalyticsEvent, sanitizeTelemetryPayload } from "@/lib/api/analytics";
import { getRateLimitPolicy } from "@/lib/auth/rate-limit";

describe("privacy-first analytics payload sanitizer", () => {
  it("accepts allowlisted events and safe dimensions", () => {
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "time:60:english" })).toEqual({
      eventName: "test_start",
      dimension: "time:60:english",
      durationMs: 0,
    });
    expect(
      sanitizeTelemetryPayload({ event: "session_dwell", dimension: "30to120s", durationMs: 42_500 }),
    ).toEqual({
      eventName: "session_dwell",
      dimension: "30to120s",
      durationMs: 42_500,
    });
  });

  it("rejects unknown events, invalid dimensions, and negative durations", () => {
    expect(sanitizeTelemetryPayload({ event: "custom_pii_event", dimension: "abc" })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "user@example.com" })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "session_dwell", durationMs: -10 })).toBeNull();
    expect(sanitizeTelemetryPayload("not-an-object")).toBeNull();
  });

  it("enforces per-event dimension allowlists derived from real client call sites", () => {
    // Accepted: values the client genuinely emits.
    expect(sanitizeTelemetryPayload({ event: "test_complete", dimension: "zen:english" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "words:50:python" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "quote:english" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "mode_select", dimension: "javascript" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "theme_toggle", dimension: "dark" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "sound_toggle", dimension: "typewriter" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "game_start", dimension: "word-race" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "lesson_complete", dimension: "story" })).not.toBeNull();
    expect(sanitizeTelemetryPayload({ event: "session_start", dimension: "returning" })).not.toBeNull();

    // Rejected: invented dimensions that would mint unbounded telemetry rows.
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "time:60:klingon" })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "time:9999:english" })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "test_start", dimension: "time:5:english" })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "theme_toggle", dimension: "neon-glow-mode" })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "game_start", dimension: `${"x".repeat(32)}` })).toBeNull();
    expect(sanitizeTelemetryPayload({ event: "session_start", dimension: "bot-42" })).toBeNull();
  });

  it("has an analytics rate-limit policy", () => {
    expect(getRateLimitPolicy({}, "analytics")).toEqual({ limit: 60, windowSeconds: 60 });
    expect(getRateLimitPolicy({ AUTH_ANALYTICS_LIMIT: "7" }, "analytics").limit).toBe(7);
  });
});

describe("analytics endpoint security guards", () => {
  const origin = "https://thinktotype.pages.dev";

  it("rejects cross-origin POSTs, non-JSON content types, and oversized payloads", async () => {
    const crossOrigin = await handleAnalyticsEvent(
      new Request(`${origin}/api/analytics/event`, {
        method: "POST",
        headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
        body: JSON.stringify({ event: "test_start" }),
      }),
      { APP_ORIGIN: origin },
    );
    expect(crossOrigin.status).toBe(403);
    expect(crossOrigin.headers.get("x-content-type-options")).toBe("nosniff");

    const textPlain = await handleAnalyticsEvent(
      new Request(`${origin}/api/analytics/event`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "text/plain" },
        body: JSON.stringify({ event: "test_start" }),
      }),
      { APP_ORIGIN: origin },
    );
    expect(textPlain.status).toBe(415);

    const oversized = await handleAnalyticsEvent(
      new Request(`${origin}/api/analytics/event`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ event: "test_start", dimension: "a".repeat(600) }),
      }),
      { APP_ORIGIN: origin },
    );
    expect(oversized.status).toBe(413);
  });

  it("rejects SQLi/XSS-shaped dimensions and sets security headers on 204 fallback", async () => {
    const sqli = await handleAnalyticsEvent(
      new Request(`${origin}/api/analytics/event`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ event: "test_start", dimension: "x'); DROP TABLE Score;--" }),
      }),
      { APP_ORIGIN: origin },
    );
    expect(sqli.status).toBe(400);

    const ok = await handleAnalyticsEvent(
      new Request(`${origin}/api/analytics/event`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ event: "test_start", dimension: "time:60:english" }),
      }),
      { APP_ORIGIN: origin },
    );
    expect(ok.status).toBe(204);
    expect(ok.headers.get("x-content-type-options")).toBe("nosniff");
    expect(ok.headers.get("x-frame-options")).toBe("DENY");
  });
});
