import { isPreviewSandboxRuntime } from "@/lib/auth/env";

export type TelemetryEventName =
  | "session_start"
  | "session_dwell"
  | "test_start"
  | "test_complete"
  | "lesson_complete"
  | "game_start"
  | "mode_select"
  | "theme_toggle"
  | "sound_toggle";

const FIRST_SEEN_KEY = "ttt-first-seen";
const SESSION_SENT_KEY = "ttt-session-pinged";
const ENDPOINT = "/api/analytics/event";

function sanitizeDimension(raw?: string): string {
  if (!raw) return "none";
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9:_-]/g, "").slice(0, 32);
  return cleaned || "none";
}

function canEmit(): boolean {
  if (typeof window === "undefined") return false;
  if (isPreviewSandboxRuntime()) return false;
  // Respect Do Not Track / Global Privacy Control signals.
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true || navigator.doNotTrack === "1") return false;
  return true;
}

export function trackEvent(event: TelemetryEventName, dimension?: string, durationMs?: number): void {
  if (!canEmit()) return;
  const payload = JSON.stringify({
    event,
    dimension: sanitizeDimension(dimension),
    ...(durationMs !== undefined ? { durationMs: Math.max(0, Math.round(durationMs)) } : {}),
  });

  try {
    if (event === "session_dwell" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    }
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: event === "session_dwell",
    }).catch(() => undefined);
  } catch {
    // Telemetry must never break typing UX.
  }
}

export function trackSessionStartOnce(): void {
  if (!canEmit()) return;
  try {
    if (window.sessionStorage.getItem(SESSION_SENT_KEY) === "1") return;
    window.sessionStorage.setItem(SESSION_SENT_KEY, "1");
    const firstSeen = window.localStorage.getItem(FIRST_SEEN_KEY);
    const visitorKind = firstSeen ? "returning" : "new";
    if (!firstSeen) {
      window.localStorage.setItem(FIRST_SEEN_KEY, new Date().toISOString().slice(0, 10));
    }
    trackEvent("session_start", visitorKind);
  } catch {
    // Ignore storage privacy restrictions.
  }
}

export function attachSessionDwellTracker(): () => void {
  if (typeof window === "undefined") return () => undefined;
  let startedAt = Date.now();
  let sent = false;

  const flush = () => {
    if (sent) return;
    const elapsed = Date.now() - startedAt;
    if (elapsed < 3_000) return;
    sent = true;
    const bucket = elapsed < 30_000 ? "under30s" : elapsed < 120_000 ? "30to120s" : elapsed < 600_000 ? "2to10m" : "over10m";
    trackEvent("session_dwell", bucket, elapsed);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") flush();
    else {
      startedAt = Date.now();
      sent = false;
    }
  };

  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    window.removeEventListener("pagehide", flush);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
