export type TestMode = "time" | "words" | "quote" | "zen";
export type TypingDifficulty = "standard" | "strict-word" | "no-mistakes";
export type CaretStyle = "bar" | "underline" | "block" | "off";
export type SoundProfile = "tactile" | "soft" | "typewriter" | "off";

export interface TypingSettings {
  caretStyle: CaretStyle;
  soundProfile: SoundProfile;
  difficulty: TypingDifficulty;
  focusDim: boolean;
  smoothCaret: boolean;
}

export interface LocalRunRecord {
  runId: string;
  modeKey: string;
  testMode: TestMode;
  contentMode: string;
  wpm: number;
  rawSpeed: number;
  accuracy: number;
  consistency: number;
  timeTaken: number;
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  completedAt: string;
}

export interface DailyStreakState {
  count: number;
  lastDate: string; // YYYY-MM-DD (local)
}

export const SETTINGS_STORAGE_KEY = "ttt-settings";
export const CARET_COOKIE_NAME = "ttt_caret_style";
export const HISTORY_STORAGE_KEY = "ttt-history";
export const STREAK_STORAGE_KEY = "ttt-streak";
export const XP_STORAGE_KEY = "operativeLifetimeXP";
export const XP_RUNS_STORAGE_KEY = "ttt-xp-runs";
export const MAX_LOCAL_HISTORY = 100;

export const DEFAULT_TYPING_SETTINGS: TypingSettings = {
  caretStyle: "bar",
  soundProfile: "off",
  difficulty: "standard",
  focusDim: true,
  smoothCaret: true,
};

export interface TypingQuote {
  id: string;
  length: "short" | "medium" | "long";
  text: string;
  attribution: string;
}

export const TYPING_QUOTES: readonly TypingQuote[] = [
  {
    id: "craft-rhythm",
    length: "short",
    text: "Speed follows accuracy when your fingers stop hesitating over every letter.",
    attribution: "Think to Type Practice Bank",
  },
  {
    id: "home-row",
    length: "short",
    text: "Anchor both index fingers on F and J, relax your wrists, and let your gaze lead the cursor.",
    attribution: "Think to Type Practice Bank",
  },
  {
    id: "clean-code",
    length: "short",
    text: "Simple functions with clear names are faster to read, easier to test, and safer to change.",
    attribution: "Think to Type Practice Bank",
  },
  {
    id: "deliberate-practice",
    length: "medium",
    text: "Typing smoothly is less about frantic bursts and more about keeping a steady cadence across hard transitions. Notice the two or three letter pairs that slow you down, slow down just enough to hit them cleanly, and let speed build naturally over a week of short daily sessions.",
    attribution: "Think to Type Practice Bank",
  },
  {
    id: "keyboard-ergonomics",
    length: "medium",
    text: "Keep your shoulders level, elbows near ninety degrees, and palms floating above the desk while moving. Short breaks every twenty minutes prevent tension from creeping into your forearms and keep your rhythm even during longer tests.",
    attribution: "Think to Type Practice Bank",
  },
  {
    id: "systems-focus",
    length: "long",
    text: "Reliable software rarely comes from typing faster than you think. It comes from staying calm when a subtle edge case appears, reading the exact line that changed, and writing one clear fix that holds up under real load. Treat every typing test the same way: breathe at the start, keep your eyes two words ahead, recover immediately from a typo, and finish with a higher floor than yesterday.",
    attribution: "Think to Type Practice Bank",
  },
];

export function computeNetWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;
  const minutes = Math.max(0.005, elapsedMs / 60_000);
  return Math.max(0, Math.round(correctChars / 5 / minutes));
}

export function computeRawWpm(totalTypedChars: number, elapsedMs: number): number {
  if (totalTypedChars <= 0 || elapsedMs <= 0) return 0;
  const minutes = Math.max(0.005, elapsedMs / 60_000);
  return Math.max(0, Math.round(totalTypedChars / 5 / minutes));
}

export function computeKeystrokeAccuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  const boundedCorrect = Math.max(0, Math.min(totalKeystrokes, correctKeystrokes));
  return Math.round((boundedCorrect / totalKeystrokes) * 100);
}

/**
 * Consistency score derived from coefficient of variation of per-second Raw WPM.
 * Matches standard 0–100 clamping while resisting single-sample zeroes.
 */
export function computeConsistency(rawHistory: readonly number[]): number {
  const samples = rawHistory.filter((value) => Number.isFinite(value) && value >= 0);
  if (samples.length < 2) return samples.length === 1 ? 100 : 0;
  const mean = samples.reduce((sum, val) => sum + val, 0) / samples.length;
  if (mean <= 0) return 0;
  const variance = samples.reduce((sum, val) => sum + (val - mean) ** 2, 0) / samples.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;
  return Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
}

export function formatLocalDay(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VALID_CARET_STYLES: readonly CaretStyle[] = ["bar", "underline", "block", "off"];

export function readCaretStyleCookie(): CaretStyle | null {
  if (typeof document === "undefined") return null;
  try {
    const entries = document.cookie.split(";");
    for (const entry of entries) {
      const [rawKey, ...rest] = entry.trim().split("=");
      if (rawKey === CARET_COOKIE_NAME) {
        const value = decodeURIComponent(rest.join("=")) as CaretStyle;
        return VALID_CARET_STYLES.includes(value) ? value : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCaretStyleCookie(style: CaretStyle): void {
  if (typeof document === "undefined") return;
  try {
    const secureFlag =
      typeof window !== "undefined" && window.location?.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CARET_COOKIE_NAME}=${encodeURIComponent(style)}; path=/; max-age=31536000; SameSite=Lax${secureFlag}`;
  } catch {
    // Ignore cookie write errors in restricted browsing modes.
  }
}

export function loadTypingSettings(): TypingSettings {
  const parsed = parseLocalStorage<Partial<TypingSettings>>(SETTINGS_STORAGE_KEY, {});
  const cookieCaret = readCaretStyleCookie();
  const validSound: SoundProfile[] = ["tactile", "soft", "typewriter", "off"];
  const validDiff: TypingDifficulty[] = ["standard", "strict-word", "no-mistakes"];
  return {
    caretStyle: cookieCaret
      ? cookieCaret
      : VALID_CARET_STYLES.includes(parsed.caretStyle as CaretStyle)
        ? (parsed.caretStyle as CaretStyle)
        : DEFAULT_TYPING_SETTINGS.caretStyle,
    soundProfile: validSound.includes(parsed.soundProfile as SoundProfile)
      ? (parsed.soundProfile as SoundProfile)
      : DEFAULT_TYPING_SETTINGS.soundProfile,
    difficulty: validDiff.includes(parsed.difficulty as TypingDifficulty)
      ? (parsed.difficulty as TypingDifficulty)
      : DEFAULT_TYPING_SETTINGS.difficulty,
    focusDim: typeof parsed.focusDim === "boolean" ? parsed.focusDim : DEFAULT_TYPING_SETTINGS.focusDim,
    smoothCaret:
      typeof parsed.smoothCaret === "boolean" ? parsed.smoothCaret : DEFAULT_TYPING_SETTINGS.smoothCaret,
  };
}

export function saveTypingSettings(settings: TypingSettings): void {
  writeCaretStyleCookie(settings.caretStyle);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function loadLocalHistory(): LocalRunRecord[] {
  const parsed = parseLocalStorage<unknown>(HISTORY_STORAGE_KEY, []);
  return Array.isArray(parsed) ? (parsed as LocalRunRecord[]) : [];
}

export function recordLocalRun(run: LocalRunRecord): {
  isPersonalBest: boolean;
  history: LocalRunRecord[];
  streak: DailyStreakState;
} {
  const existing = loadLocalHistory();
  const alreadySaved = existing.some((item) => item.runId === run.runId);
  const priorBest = existing
    .filter((item) => item.modeKey === run.modeKey && item.runId !== run.runId)
    .reduce((max, item) => Math.max(max, item.wpm), 0);
  const isPersonalBest = run.wpm > 0 && run.wpm > priorBest;

  const history = alreadySaved
    ? existing
    : [run, ...existing].slice(0, MAX_LOCAL_HISTORY);

  if (typeof window !== "undefined" && !alreadySaved) {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage errors.
    }
  }

  const streak = updateDailyStreak(new Date(run.completedAt));
  return { isPersonalBest, history, streak };
}

export function getPersonalBestForMode(modeKey: string): number {
  return loadLocalHistory()
    .filter((item) => item.modeKey === modeKey)
    .reduce((max, item) => Math.max(max, item.wpm), 0);
}

export function loadDailyStreak(): DailyStreakState {
  const parsed = parseLocalStorage<Partial<DailyStreakState>>(STREAK_STORAGE_KEY, {});
  if (typeof parsed.count === "number" && typeof parsed.lastDate === "string") {
    return { count: Math.max(0, Math.floor(parsed.count)), lastDate: parsed.lastDate };
  }
  return { count: 0, lastDate: "" };
}

export function updateDailyStreak(now = new Date()): DailyStreakState {
  const today = formatLocalDay(now);
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  const yesterday = formatLocalDay(yesterdayDate);

  const current = loadDailyStreak();
  let next: DailyStreakState;
  if (current.lastDate === today) {
    next = current.count > 0 ? current : { count: 1, lastDate: today };
  } else if (current.lastDate === yesterday) {
    next = { count: current.count + 1, lastDate: today };
  } else {
    next = { count: 1, lastDate: today };
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  }
  return next;
}

/**
 * Idempotently credits session XP for a given runId so refreshing /results
 * never double-counts XP.
 */
export function persistLifetimeXp(runId: string | null, earnedXp: number): number {
  if (typeof window === "undefined") return earnedXp;
  const storedRaw = window.localStorage.getItem(XP_STORAGE_KEY);
  const currentXp = Math.max(0, parseInt(storedRaw ?? "0", 10) || 0);
  if (!runId || earnedXp <= 0) return currentXp;

  const creditedRuns = parseLocalStorage<string[]>(XP_RUNS_STORAGE_KEY, []);
  if (Array.isArray(creditedRuns) && creditedRuns.includes(runId)) {
    return currentXp;
  }
  const nextXp = currentXp + earnedXp;
  const nextRuns = [runId, ...(Array.isArray(creditedRuns) ? creditedRuns : [])].slice(0, 100);
  try {
    window.localStorage.setItem(XP_STORAGE_KEY, String(nextXp));
    window.localStorage.setItem(XP_RUNS_STORAGE_KEY, JSON.stringify(nextRuns));
  } catch {
    // Ignore storage errors.
  }
  return nextXp;
}

export function pickQuote(preferredLength?: "short" | "medium" | "long"): TypingQuote {
  const pool = preferredLength
    ? TYPING_QUOTES.filter((q) => q.length === preferredLength)
    : TYPING_QUOTES;
  const candidates = pool.length > 0 ? pool : TYPING_QUOTES;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Builds character accuracy breakdown across expected text and typed words
 * for display on ResultsPage.
 */
export function computeCharBreakdown(expectedText: string, typedText: string): {
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
} {
  let correctChars = 0;
  let incorrectChars = 0;
  const minLen = Math.min(expectedText.length, typedText.length);
  for (let i = 0; i < minLen; i += 1) {
    if (typedText[i] === expectedText[i]) correctChars += 1;
    else incorrectChars += 1;
  }
  const extraChars = Math.max(0, typedText.length - expectedText.length);
  const missedChars = Math.max(0, expectedText.length - typedText.length);
  return { correctChars, incorrectChars, extraChars, missedChars };
}
