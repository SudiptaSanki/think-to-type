import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CARET_COOKIE_NAME,
  computeCharBreakdown,
  computeConsistency,
  computeKeystrokeAccuracy,
  computeNetWpm,
  computeRawWpm,
  DEFAULT_TYPING_SETTINGS,
  loadTypingSettings,
  persistLifetimeXp,
  recordLocalRun,
  saveTypingSettings,
} from "@/lib/typing/client-metrics";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("client typing metrics", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { localStorage: createMemoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("computes net WPM, raw WPM, keystroke accuracy, and CV consistency", () => {
    expect(computeNetWpm(50, 10_000)).toBe(60);
    expect(computeRawWpm(60, 10_000)).toBe(72);
    expect(computeKeystrokeAccuracy(18, 20)).toBe(90);
    expect(computeKeystrokeAccuracy(0, 0)).toBe(100);
    expect(computeConsistency([60, 60, 60])).toBe(100);
    expect(computeConsistency([40, 80])).toBeLessThan(80);
  });

  it("computes four-part character breakdown", () => {
    expect(computeCharBreakdown("hello", "hxllo!")).toEqual({
      correctChars: 4,
      incorrectChars: 1,
      extraChars: 1,
      missedChars: 0,
    });
    expect(computeCharBreakdown("typing", "typ")).toEqual({
      correctChars: 3,
      incorrectChars: 0,
      extraChars: 0,
      missedChars: 3,
    });
  });

  it("persists lifetime XP idempotently per runId", () => {
    const first = persistLifetimeXp("run-1", 120);
    const duplicate = persistLifetimeXp("run-1", 120);
    const second = persistLifetimeXp("run-2", 80);
    expect(first).toBe(120);
    expect(duplicate).toBe(120);
    expect(second).toBe(200);
  });

  it("tracks personal best and daily streak in localStorage", () => {
    const run1 = recordLocalRun({
      runId: "r1",
      modeKey: "time:60:english",
      testMode: "time",
      contentMode: "english",
      wpm: 65,
      rawSpeed: 70,
      accuracy: 96,
      consistency: 88,
      timeTaken: 60,
      correctChars: 325,
      incorrectChars: 12,
      extraChars: 0,
      missedChars: 0,
      completedAt: "2026-12-20T12:00:00.000Z",
    });
    expect(run1.isPersonalBest).toBe(true);
    expect(run1.streak.count).toBe(1);

    const run2 = recordLocalRun({
      runId: "r2",
      modeKey: "time:60:english",
      testMode: "time",
      contentMode: "english",
      wpm: 72,
      rawSpeed: 75,
      accuracy: 98,
      consistency: 91,
      timeTaken: 60,
      correctChars: 360,
      incorrectChars: 6,
      extraChars: 0,
      missedChars: 0,
      completedAt: "2026-12-21T12:00:00.000Z",
    });
    expect(run2.isPersonalBest).toBe(true);
    expect(run2.streak.count).toBe(2);
    expect(run2.history).toHaveLength(2);
  });

  it("defaults to vertical line cursor and persists preference in a local cookie", () => {
    let cookieJar = "";
    vi.stubGlobal("document", {
      get cookie() {
        return cookieJar;
      },
      set cookie(value: string) {
        cookieJar = value.split(";")[0];
      },
    });
    vi.stubGlobal("window", {
      localStorage: createMemoryStorage(),
      location: { protocol: "https:" },
    });

    expect(loadTypingSettings().caretStyle).toBe("bar");
    saveTypingSettings({ ...DEFAULT_TYPING_SETTINGS, caretStyle: "underline" });
    expect(cookieJar).toBe(`${CARET_COOKIE_NAME}=underline`);
    window.localStorage.clear();
    expect(loadTypingSettings().caretStyle).toBe("underline");
  });
});
