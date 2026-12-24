import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, Flame, RotateCcw, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import {
  TYPING_CONTENT_MODES,
  WORD_SETS_BY_MODE,
  type TypingContentMode,
} from "@/content/word-sets";
import { useAuth } from "@/context/AuthContext";
import { trackEvent } from "@/lib/analytics/client";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import { sound } from "@/lib/sound";
import {
  computeCharBreakdown,
  computeConsistency,
  computeKeystrokeAccuracy,
  computeNetWpm,
  computeRawWpm,
  getPersonalBestForMode,
  loadDailyStreak,
  loadTypingSettings,
  pickQuote,
  saveTypingSettings,
  type CaretStyle,
  type TestMode,
  type TypingSettings,
} from "@/lib/typing/client-metrics";
import { CommandPalette } from "@/components/typing/CommandPalette";
import { TypingStage } from "@/components/typing/TypingStage";

const TIME_OPTIONS = [15, 30, 60, 120] as const;
const WORD_COUNT_OPTIONS = [10, 25, 50, 100] as const;
const TEST_MODES: readonly TestMode[] = ["time", "words", "quote", "zen"];

function generatePracticeText(
  wordCount: number,
  includePunctuation: boolean,
  includeNumbers: boolean,
  mode: TypingContentMode,
): string {
  const result: string[] = [];
  const puncMarks = [",", ".", "?", "!", ";", ":", '"', "'"];
  const sourceArray = WORD_SETS_BY_MODE[mode];

  for (let i = 0; i < wordCount; i += 1) {
    let word = sourceArray[Math.floor(Math.random() * sourceArray.length)];

    if (includeNumbers && Math.random() < 0.15 && mode === "english") {
      word = Math.floor(Math.random() * 1000).toString();
    } else if (includePunctuation && mode === "english") {
      if (Math.random() < 0.2) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
      }
      if (Math.random() < 0.15) {
        const mark = puncMarks[Math.floor(Math.random() * puncMarks.length)];
        word = mark === '"' || mark === "'" ? `${mark}${word}${mark}` : `${word}${mark}`;
      }
    }
    result.push(word);
  }
  return result.join(" ");
}

interface PracticeMobileBarProps {
  dimChrome: boolean;
  wordMode: TypingContentMode;
  testMode: TestMode;
  targetDuration: number;
  wordCountSetting: number;
  isMuted: boolean;
  onToggleSound: () => void;
  onOpenPalette: () => void;
}

const PracticeMobileBar = memo(function PracticeMobileBar({
  dimChrome,
  wordMode,
  testMode,
  targetDuration,
  wordCountSetting,
  isMuted,
  onToggleSound,
  onOpenPalette,
}: PracticeMobileBarProps) {
  const modeSummary =
    testMode === "time" ? `${targetDuration}s` : testMode === "words" ? `${wordCountSetting}w` : testMode;

  return (
    <div
      className={`flex md:hidden items-center justify-between gap-2 mb-6 px-3.5 py-2 rounded-xl border border-[var(--page-border)] bg-[var(--card-surface-alt)] text-[var(--page-ink)] font-mono text-xs transition-opacity duration-300 ${
        dimChrome ? "opacity-25" : "opacity-100"
      }`}
    >
      <span className="truncate">
        {wordMode} · {modeSummary}
      </span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={isMuted ? "Enable keystroke sound" : "Mute keystroke sound"}
          className="p-2 rounded-lg text-[var(--page-ink-muted)] hover:text-[var(--page-ink)] hover:bg-[var(--page-bg-muted)]/60 transition-colors cursor-pointer"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#E04F16] dark:text-[#FF6B2B]" />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenPalette}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#FF6B2B] text-[#171510] font-semibold cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" /> Settings
        </button>
      </div>
    </div>
  );
});

interface PracticeToolbarProps {
  dimChrome: boolean;
  wordMode: TypingContentMode;
  testMode: TestMode;
  includePunctuation: boolean;
  includeNumbers: boolean;
  timerSetting: string;
  customTime: number;
  wordCountSetting: number;
  caretStyle: CaretStyle;
  isMuted: boolean;
  onTogglePunctuation: () => void;
  onToggleNumbers: () => void;
  onSelectTestMode: (mode: TestMode) => void;
  onSelectTimerSetting: (value: string) => void;
  onChangeCustomTime: (seconds: number) => void;
  onSelectWordCount: (count: number) => void;
  onSelectCaretStyle: (style: CaretStyle) => void;
  onToggleSound: () => void;
  onOpenPalette: () => void;
}

const PracticeToolbar = memo(function PracticeToolbar({
  dimChrome,
  wordMode,
  testMode,
  includePunctuation,
  includeNumbers,
  timerSetting,
  customTime,
  wordCountSetting,
  caretStyle,
  isMuted,
  onTogglePunctuation,
  onToggleNumbers,
  onSelectTestMode,
  onSelectTimerSetting,
  onChangeCustomTime,
  onSelectWordCount,
  onSelectCaretStyle,
  onToggleSound,
  onOpenPalette,
}: PracticeToolbarProps) {
  const showEnglishModifiers = wordMode === "english" && testMode !== "quote";
  const inactiveBtn =
    "text-[var(--page-ink-muted)] hover:text-[var(--page-ink)] hover:bg-[var(--page-bg-muted)]/60";
  const activeModeBtn = "bg-[var(--page-ink)] text-[var(--page-bg)] font-semibold";
  const activeAccentBtn = "bg-[#FF6B2B] text-[#171510] font-semibold";

  return (
    <div
      data-testid="practice-toolbar"
      className={`hidden md:flex flex-nowrap items-center justify-center gap-1.5 w-fit max-w-full mx-auto overflow-x-auto no-scrollbar whitespace-nowrap rounded-xl border border-[var(--page-border)] bg-[var(--card-surface-alt)] px-2.5 py-1.5 mb-10 font-mono text-xs text-[var(--page-ink)] transition-opacity duration-300 ${
        dimChrome ? "opacity-20 hover:opacity-100" : "opacity-100"
      }`}
    >
      {showEnglishModifiers && (
        <>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onTogglePunctuation}
              aria-pressed={includePunctuation}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                includePunctuation ? activeAccentBtn : inactiveBtn
              }`}
            >
              @ punc
            </button>
            <button
              type="button"
              onClick={onToggleNumbers}
              aria-pressed={includeNumbers}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                includeNumbers ? activeAccentBtn : inactiveBtn
              }`}
            >
              # num
            </button>
          </div>
          <div className="w-px h-4 bg-[var(--page-border)] shrink-0" />
        </>
      )}

      <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Test mode">
        {TEST_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onSelectTestMode(mode)}
            aria-pressed={testMode === mode}
            className={`px-2.5 py-1 rounded-lg capitalize transition-colors cursor-pointer ${
              testMode === mode ? activeModeBtn : inactiveBtn
            }`}
          >
            {mode}
          </button>
        ))}
      </div>

      {testMode === "time" && (
        <>
          <div className="w-px h-4 bg-[var(--page-border)] shrink-0" />
          <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Duration">
            {TIME_OPTIONS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onSelectTimerSetting(String(t))}
                aria-pressed={timerSetting === String(t)}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  timerSetting === String(t) ? activeModeBtn : inactiveBtn
                }`}
              >
                {t}s
              </button>
            ))}
            <button
              type="button"
              onClick={() => onSelectTimerSetting("custom")}
              aria-pressed={timerSetting === "custom"}
              className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                timerSetting === "custom" ? activeModeBtn : inactiveBtn
              }`}
            >
              custom
            </button>
            {timerSetting === "custom" && (
              <input
                type="number"
                value={customTime}
                min={15}
                max={120}
                aria-label="Custom timer seconds"
                onChange={(e) =>
                  onChangeCustomTime(Math.max(15, Math.min(120, parseInt(e.target.value, 10) || 60)))
                }
                className="bg-[var(--page-bg)] border border-[var(--page-border)] px-2 py-1 outline-none focus:border-[#FF6B2B] w-14 text-center rounded-lg text-[var(--page-ink)]"
              />
            )}
          </div>
        </>
      )}

      {testMode === "words" && (
        <>
          <div className="w-px h-4 bg-[var(--page-border)] shrink-0" />
          <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Word count">
            {WORD_COUNT_OPTIONS.map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onSelectWordCount(count)}
                aria-pressed={wordCountSetting === count}
                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                  wordCountSetting === count ? activeModeBtn : inactiveBtn
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="w-px h-4 bg-[var(--page-border)] shrink-0" />

      <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Cursor style">
        <button
          type="button"
          onClick={() => onSelectCaretStyle("bar")}
          aria-pressed={caretStyle === "bar"}
          title="Vertical line cursor"
          className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
            caretStyle === "bar" ? activeModeBtn : inactiveBtn
          }`}
        >
          | line
        </button>
        <button
          type="button"
          onClick={() => onSelectCaretStyle("underline")}
          aria-pressed={caretStyle === "underline"}
          title="Underline cursor"
          className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
            caretStyle === "underline" ? activeModeBtn : inactiveBtn
          }`}
        >
          _ underline
        </button>
      </div>

      <div className="w-px h-4 bg-[var(--page-border)] shrink-0" />

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleSound}
          aria-label={isMuted ? "Enable keystroke sound" : "Mute keystroke sound"}
          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${inactiveBtn}`}
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#E04F16] dark:text-[#FF6B2B]" />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Open command palette"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${inactiveBtn}`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" /> Options
        </button>
      </div>
    </div>
  );
});

const PracticeGuideSection = memo(function PracticeGuideSection({ dimChrome }: { dimChrome: boolean }) {
  return (
    <section
      aria-labelledby="practice-guide-heading"
      className={`mt-16 pt-10 border-t border-[var(--page-border)] grid grid-cols-1 md:grid-cols-2 gap-8 transition-opacity duration-300 ${
        dimChrome ? "opacity-20" : "opacity-100"
      }`}
    >
      <div>
        <h2 id="practice-guide-heading" className="text-lg font-semibold tracking-tight mb-3">
          How typing speed and accuracy are measured
        </h2>
        <p className="text-sm text-[var(--page-ink-muted)] leading-relaxed mb-3">
          Net WPM counts every five correctly typed characters as one standard word divided by elapsed minutes. Raw WPM measures gross keystrokes before subtracting errors, and Consistency measures how steady your per-second pace stays across the run.
        </p>
        <p className="text-sm text-[var(--page-ink-muted)] leading-relaxed">
          Guests get full access to timed tests, word counts, quotes, zen mode, sound profiles, local personal bests, and daily streaks without creating an account. Signed-in accounts with a claimed username also record server-verified timed runs on the leaderboard.
        </p>
      </div>
      <div>
        <h2 className="text-lg font-semibold tracking-tight mb-3">Keyboard shortcuts</h2>
        <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm font-mono">
          <dt className="text-[var(--page-ink)] font-semibold">Tab + Enter</dt>
          <dd className="text-[var(--page-ink-muted)]">Instant restart</dd>
          <dt className="text-[var(--page-ink)] font-semibold">Esc / Ctrl+K</dt>
          <dd className="text-[var(--page-ink-muted)]">Open options</dd>
          <dt className="text-[var(--page-ink)] font-semibold">Backspace</dt>
          <dd className="text-[var(--page-ink-muted)]">Fix active error (Standard)</dd>
          <dt className="text-[var(--page-ink)] font-semibold">Shift + Enter</dt>
          <dd className="text-[var(--page-ink-muted)]">Retry from Results screen</dd>
        </dl>
      </div>
    </section>
  );
});

export function PracticePage() {
  usePageMeta({
    title: "Typing Practice & WPM Speed Test | Think to Type",
    description:
      "Free online typing speed test with timed, word-count, quote, and zen modes across English, JavaScript, Python, and HTML.",
    path: "/practice",
  });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const initialModeParam = searchParams.get("mode");
  const drillParam = searchParams.get("drill") ?? "";

  const [testMode, setTestMode] = useState<TestMode>(() => {
    if (initialModeParam === "words" || initialModeParam === "quote" || initialModeParam === "zen") {
      return initialModeParam;
    }
    return "time";
  });
  const [timerSetting, setTimerSetting] = useState<string>(
    initialModeParam === "custom" ? "custom" : "60",
  );
  const [customTime, setCustomTime] = useState<number>(60);
  const [wordCountSetting, setWordCountSetting] = useState<number>(25);
  const [includePunctuation, setIncludePunctuation] = useState<boolean>(false);
  const [includeNumbers, setIncludeNumbers] = useState<boolean>(false);
  const [wordMode, setWordMode] = useState<TypingContentMode>("english");
  const [settings, setSettings] = useState<TypingSettings>(() => loadTypingSettings());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pointerActive, setPointerActive] = useState(false);
  const [isStageFocused, setIsStageFocused] = useState<boolean>(true);

  const [text, setText] = useState<string>("");
  const [quoteAttribution, setQuoteAttribution] = useState<string>("");
  const [challengeError, setChallengeError] = useState("");
  const [modeNotice, setModeNotice] = useState("");
  const [inputState, setInputState] = useState<{ typed: string; errors: number[] }>({
    typed: "",
    errors: [],
  });
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [wpm, setWpm] = useState<number>(0);
  const [accuracy, setAccuracy] = useState<number>(100);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);
  const [streakCount, setStreakCount] = useState<number>(() => loadDailyStreak().count);

  const missedKeysRef = useRef<Record<string, number>>({});
  const keystrokeTotalRef = useRef(0);
  const keystrokeCorrectRef = useRef(0);
  const challengeIdRef = useRef<string | null>(null);
  const challengeSequenceRef = useRef(0);
  const challengeStartedRef = useRef(false);
  const challengeStartPendingRef = useRef(false);
  const pendingChallengeKeysRef = useRef<string[]>([]);
  const typingStartedRef = useRef(false);
  const finishGuardRef = useRef(false);
  const inputStateRef = useRef(inputState);
  const textRef = useRef(text);
  const startTimeRef = useRef<number | null>(startTime);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wpmHistoryRef = useRef<number[]>([]);
  const rawHistoryRef = useRef<number[]>([]);
  const errorHistoryRef = useRef<number[]>([]);
  const lastErrorCountRef = useRef<number>(0);
  const lastSampleSecondRef = useRef<number>(0);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    inputStateRef.current = inputState;
  }, [inputState]);
  useEffect(() => {
    textRef.current = text;
  }, [text]);
  useEffect(() => {
    startTimeRef.current = startTime;
  }, [startTime]);

  const focusStage = useCallback(() => {
    textareaRef.current?.focus();
    setIsStageFocused(true);
  }, []);

  const updateSettings = useCallback((patch: Partial<TypingSettings>) => {
    if (patch.soundProfile !== undefined) {
      trackEvent("sound_toggle", patch.soundProfile);
    }
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveTypingSettings(next);
      return next;
    });
  }, []);

  const flashNotice = useCallback((message: string) => {
    setModeNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setModeNotice(""), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const targetDuration = useMemo(
    () =>
      Math.max(
        15,
        Math.min(120, timerSetting === "custom" ? customTime : parseInt(timerSetting, 10) || 60),
      ),
    [timerSetting, customTime],
  );

  const modeKey = useMemo(() => {
    if (testMode === "time") return `time:${targetDuration}:${wordMode}`;
    if (testMode === "words") return `words:${wordCountSetting}:${wordMode}`;
    if (testMode === "quote") return "quote:english";
    return `zen:${wordMode}`;
  }, [testMode, targetDuration, wordCountSetting, wordMode]);

  const personalBest = useMemo(() => getPersonalBestForMode(modeKey), [modeKey]);

  const serverDifficulty = useMemo(() => {
    if (wordMode !== "english") return wordMode;
    if (includePunctuation && includeNumbers) return "hard";
    if (includePunctuation || includeNumbers) return "medium";
    return "easy";
  }, [wordMode, includePunctuation, includeNumbers]);

  const getRandomText = useCallback(
    (wordCount = 50) => {
      if (drillParam && wordMode === "english") {
        const targetChars = [
          ...new Set(drillParam.toLowerCase().replace(/[^a-z0-9]/g, "").split("")),
        ];
        if (targetChars.length > 0) {
          const matching = WORD_SETS_BY_MODE.english.filter((w) =>
            targetChars.some((ch) => w.includes(ch)),
          );
          if (matching.length >= 8) {
            const out: string[] = [];
            for (let i = 0; i < wordCount; i += 1) {
              out.push(matching[Math.floor(Math.random() * matching.length)]);
            }
            return out.join(" ");
          }
        }
      }
      return generatePracticeText(wordCount, includePunctuation, includeNumbers, wordMode);
    },
    [includePunctuation, includeNumbers, wordMode, drillParam],
  );

  const canUseVerifiedChallenge =
    !authLoading && Boolean(user?.username) && testMode === "time" && !drillParam;

  const initPractice = useCallback(() => {
    setTimeLeft(targetDuration);
    setElapsedSeconds(0);
    setQuoteAttribution("");
    if (testMode === "quote") {
      const q = pickQuote();
      setText(q.text);
      textRef.current = q.text;
      setQuoteAttribution(q.attribution);
    } else if (testMode === "words") {
      const generated = getRandomText(wordCountSetting);
      setText(generated);
      textRef.current = generated;
    } else {
      const generated = getRandomText(60);
      setText(generated);
      textRef.current = generated;
    }

    const sequence = ++challengeSequenceRef.current;
    challengeIdRef.current = null;
    setChallengeError("");
    setModeNotice("");
    challengeStartedRef.current = false;
    challengeStartPendingRef.current = false;
    pendingChallengeKeysRef.current = [];
    typingStartedRef.current = false;
    finishGuardRef.current = false;
    setInputState({ typed: "", errors: [] });
    inputStateRef.current = { typed: "", errors: [] };
    setIsTyping(false);
    setStartTime(null);
    startTimeRef.current = null;
    setWpm(0);
    setAccuracy(100);
    missedKeysRef.current = {};
    keystrokeTotalRef.current = 0;
    keystrokeCorrectRef.current = 0;
    wpmHistoryRef.current = [];
    rawHistoryRef.current = [];
    errorHistoryRef.current = [];
    lastErrorCountRef.current = 0;
    lastSampleSecondRef.current = 0;
    setStreakCount(loadDailyStreak().count);
    textareaRef.current?.focus();
    setIsStageFocused(document.activeElement === textareaRef.current);

    if (!canUseVerifiedChallenge) return;

    void fetch("/api/typing/challenges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: wordMode,
        durationSeconds: targetDuration,
        punctuation: wordMode === "english" && includePunctuation,
        numbers: wordMode === "english" && includeNumbers,
      }),
    })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { id?: string; prompt?: string };
      })
      .then((issued) => {
        if (
          sequence !== challengeSequenceRef.current ||
          typingStartedRef.current ||
          !issued ||
          typeof issued.id !== "string" ||
          typeof issued.prompt !== "string"
        ) {
          return;
        }
        challengeIdRef.current = issued.id;
        setText(issued.prompt);
        textRef.current = issued.prompt;
      })
      .catch(() => undefined);
  }, [
    canUseVerifiedChallenge,
    getRandomText,
    includeNumbers,
    includePunctuation,
    targetDuration,
    testMode,
    wordCountSetting,
    wordMode,
  ]);

  useEffect(() => {
    initPractice();
  }, [initPractice]);

  const finishPractice = useCallback(() => {
    if (finishGuardRef.current) return;
    finishGuardRef.current = true;
    setIsTyping(false);

    const elapsedMs = startTimeRef.current
      ? Math.max(100, Date.now() - startTimeRef.current)
      : 1000;
    const elapsedSec = Math.max(1, Math.round(elapsedMs / 1000));
    const typedText = inputStateRef.current.typed;
    const expectedText = textRef.current;
    const errorCount = inputStateRef.current.errors.length;
    const correctChars = Math.max(0, typedText.length - errorCount);
    const breakdown = computeCharBreakdown(expectedText, typedText);

    const finalWpm = computeNetWpm(correctChars, elapsedMs);
    const rawSpeed = computeRawWpm(typedText.length, elapsedMs);
    const finalAcc = computeKeystrokeAccuracy(correctChars, typedText.length);
    const trueAccuracy = computeKeystrokeAccuracy(
      keystrokeCorrectRef.current,
      keystrokeTotalRef.current,
    );
    const wordsTyped = Math.round(typedText.length / 5);

    const history = wpmHistoryRef.current.length > 0 ? wpmHistoryRef.current : [finalWpm];
    const rawHist = rawHistoryRef.current.length > 0 ? rawHistoryRef.current : [rawSpeed];
    const errHist = errorHistoryRef.current.length > 0 ? errorHistoryRef.current : [errorCount];
    const consistency = computeConsistency(rawHist);
    const runId = challengeIdRef.current ?? crypto.randomUUID();

    setWpm(finalWpm);
    localStorage.setItem(
      "typingResults",
      JSON.stringify({
        runId,
        modeKey,
        testMode,
        contentMode: wordMode,
        wpm: finalWpm,
        accuracy: finalAcc,
        trueAccuracy,
        consistency,
        rawSpeed,
        timeTaken: testMode === "time" ? Math.min(targetDuration, elapsedSec) : elapsedSec,
        charsTyped: typedText.length,
        wordsTyped,
        correctChars,
        incorrectChars: errorCount,
        extraChars: breakdown.extraChars,
        missedChars: testMode === "time" ? 0 : breakdown.missedChars,
        wpmHistory: history,
        rawHistory: rawHist,
        errorHistory: errHist,
        missedKeys: missedKeysRef.current,
        typedText,
        challengeId: challengeIdRef.current,
        idempotencyKey: challengeIdRef.current ? crypto.randomUUID() : null,
        difficulty: serverDifficulty,
        completedAt: new Date().toISOString(),
      }),
    );
    trackEvent("test_complete", modeKey, elapsedMs);
    navigate("/results");
  }, [modeKey, navigate, serverDifficulty, targetDuration, testMode, wordMode]);

  // 250ms live WPM ticker + 1-second history sampling.
  useEffect(() => {
    if (!isTyping) return;
    const interval = setInterval(() => {
      if (!startTimeRef.current) return;
      const elapsedMs = Date.now() - startTimeRef.current;
      const elapsedWholeSec = Math.floor(elapsedMs / 1000);
      const typedLen = inputStateRef.current.typed.length;
      const errorLen = inputStateRef.current.errors.length;
      const correctChars = Math.max(0, typedLen - errorLen);

      const liveWpm = computeNetWpm(correctChars, elapsedMs);
      const liveRaw = computeRawWpm(typedLen, elapsedMs);
      startTransition(() => {
        setWpm(liveWpm);
        setElapsedSeconds(elapsedWholeSec);

        if (testMode === "time") {
          setTimeLeft(Math.max(0, targetDuration - elapsedWholeSec));
        }
      });

      if (elapsedWholeSec > lastSampleSecondRef.current) {
        lastSampleSecondRef.current = elapsedWholeSec;
        const errorsThisSec = Math.max(0, errorLen - lastErrorCountRef.current);
        lastErrorCountRef.current = errorLen;
        wpmHistoryRef.current.push(liveWpm);
        rawHistoryRef.current.push(liveRaw);
        errorHistoryRef.current.push(errorsThisSec);
      }

      if (testMode === "time" && elapsedWholeSec >= targetDuration) {
        finishPractice();
      }
    }, 250);
    return () => clearInterval(interval);
  }, [isTyping, targetDuration, testMode, finishPractice]);

  const handleClosePalette = useCallback(() => {
    setPaletteOpen(false);
    textareaRef.current?.focus();
    setIsStageFocused(true);
  }, []);

  // Global focus-wake on keypress when unfocused + Ctrl/Cmd+K options shortcut.
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (paletteOpen) {
          handleClosePalette();
        } else {
          setPaletteOpen(true);
        }
        return;
      }

      if (paletteOpen) return;

      const target = e.target;
      const isInteractiveTarget =
        target instanceof HTMLElement &&
        Boolean(target.closest("button, a, input, select, textarea, [role='button']"));

      if (e.key === "Escape" && !isInteractiveTarget) {
        e.preventDefault();
        e.stopPropagation();
        setPaletteOpen(true);
        return;
      }

      if (document.activeElement === textareaRef.current) return;
      if (isInteractiveTarget) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (
        e.key === "Shift" ||
        e.key === "Control" ||
        e.key === "Alt" ||
        e.key === "Meta" ||
        e.key === "CapsLock" ||
        e.key === "Tab" ||
        /^F\d{1,2}$/.test(e.key)
      ) {
        return;
      }

      // Focus-only wake when unfocused: clears overlay immediately without injecting a wake character.
      e.preventDefault();
      textareaRef.current?.focus();
      setIsStageFocused(true);
    };
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [handleClosePalette, paletteOpen]);

  const recordCharacter = useCallback(
    (character: string) => {
      const previous = inputStateRef.current;
      const currentText = textRef.current;
      const currentIndex = previous.typed.length;
      if (currentIndex >= currentText.length) return;

      const expectedChar = currentText[currentIndex];
      const isError = character !== expectedChar;
      keystrokeTotalRef.current += 1;
      if (!isError) keystrokeCorrectRef.current += 1;
      else {
        missedKeysRef.current[expectedChar] = (missedKeysRef.current[expectedChar] || 0) + 1;
      }

      sound.playKeystroke(settings.soundProfile, isError);

      const next = {
        typed: previous.typed + character,
        errors: isError ? [...previous.errors, currentIndex] : previous.errors,
      };
      inputStateRef.current = next;
      setInputState(next);

      const correctTyped = next.typed.length - next.errors.length;
      setAccuracy(computeKeystrokeAccuracy(correctTyped, next.typed.length));

      const isBoundedRun =
        Boolean(challengeIdRef.current) || testMode === "words" || testMode === "quote";
      if (isBoundedRun && next.typed.length >= currentText.length) {
        finishPractice();
        return;
      }

      if (!isBoundedRun && next.typed.length >= currentText.length - 16) {
        const extra = ` ${getRandomText(40)}`;
        textRef.current = currentText + extra;
        setText(textRef.current);
      }
    },
    [finishPractice, getRandomText, settings.soundProfile, testMode],
  );

  const handleCharacter = useCallback(
    (char: string) => {
      if (paletteOpen) return;
      setPointerActive(false);

      if (challengeIdRef.current && !challengeStartedRef.current) {
        pendingChallengeKeysRef.current.push(char);
        if (challengeStartPendingRef.current) return;
        challengeStartPendingRef.current = true;
        const requestSequence = challengeSequenceRef.current;
        const currentChallengeId = challengeIdRef.current;
        void fetch(`/api/typing/challenges/${encodeURIComponent(currentChallengeId)}/start`, {
          method: "POST",
        })
          .then((response) => {
            if (!response.ok) throw new Error("challenge_start_failed");
            if (requestSequence !== challengeSequenceRef.current) return;
            challengeStartedRef.current = true;
            typingStartedRef.current = true;
            const localStart = Date.now();
            startTimeRef.current = localStart;
            setStartTime(localStart);
            setIsTyping(true);
            trackEvent("test_start", modeKey);
            const queued = pendingChallengeKeysRef.current.splice(0);
            for (const ch of queued) recordCharacter(ch);
            setChallengeError("");
          })
          .catch(() => {
            if (requestSequence !== challengeSequenceRef.current) return;
            pendingChallengeKeysRef.current = [];
            setChallengeError("Could not start verified run. Press Tab + Enter to retry.");
          })
          .finally(() => {
            if (requestSequence === challengeSequenceRef.current) {
              challengeStartPendingRef.current = false;
            }
          });
        return;
      }

      if (!isTyping) {
        typingStartedRef.current = true;
        setIsTyping(true);
        trackEvent("test_start", modeKey);
        const localStart = Date.now();
        startTimeRef.current = localStart;
        setStartTime(localStart);
      }
      recordCharacter(char);
    },
    [isTyping, modeKey, paletteOpen, recordCharacter],
  );

  const handleBackspace = useCallback(() => {
    const previous = inputStateRef.current;
    if (previous.typed.length === 0) return;

    if (settings.difficulty === "no-mistakes") {
      flashNotice("No-Backspace rule active. Press Esc to adjust difficulty.");
      return;
    }
    if (settings.difficulty === "strict-word" && previous.typed.endsWith(" ")) {
      flashNotice("Strict Word mode blocks going back to completed words.");
      return;
    }

    const removedIndex = previous.typed.length - 1;
    const wasError = previous.errors.includes(removedIndex);
    if (wasError) {
      const targetChar = textRef.current[removedIndex];
      if (targetChar && missedKeysRef.current[targetChar]) {
        missedKeysRef.current[targetChar] -= 1;
        if (missedKeysRef.current[targetChar] <= 0) delete missedKeysRef.current[targetChar];
      }
    }

    const next = {
      typed: previous.typed.slice(0, -1),
      errors: previous.errors.filter((idx) => idx < removedIndex),
    };
    inputStateRef.current = next;
    setInputState(next);

    const correctTyped = next.typed.length - next.errors.length;
    setAccuracy(computeKeystrokeAccuracy(correctTyped, next.typed.length));
    if (startTimeRef.current) {
      setWpm(computeNetWpm(correctTyped, Date.now() - startTimeRef.current));
    }
  }, [flashNotice, settings.difficulty]);

  const handleTogglePunctuation = useCallback(() => {
    setIncludePunctuation((prev) => !prev);
    focusStage();
  }, [focusStage]);

  const handleToggleNumbers = useCallback(() => {
    setIncludeNumbers((prev) => !prev);
    focusStage();
  }, [focusStage]);

  const handleSelectTestMode = useCallback(
    (mode: TestMode) => {
      setTestMode(mode);
      trackEvent("mode_select", mode);
      focusStage();
    },
    [focusStage],
  );

  const handleSelectTimerSetting = useCallback(
    (value: string) => {
      setTimerSetting(value);
      if (value !== "custom") {
        focusStage();
      }
    },
    [focusStage],
  );

  const handleSelectWordCount = useCallback(
    (count: number) => {
      setWordCountSetting(count);
      focusStage();
    },
    [focusStage],
  );

  const handleSelectCaretStyle = useCallback(
    (style: CaretStyle) => {
      updateSettings({ caretStyle: style });
      focusStage();
    },
    [focusStage, updateSettings],
  );

  const handleToggleSound = useCallback(() => {
    updateSettings({ soundProfile: settings.soundProfile === "off" ? "tactile" : "off" });
    focusStage();
  }, [focusStage, settings.soundProfile, updateSettings]);

  const handleSelectLanguage = useCallback(
    (mode: TypingContentMode) => {
      if (testMode === "quote") return;
      setWordMode(mode);
      trackEvent("mode_select", mode);
      focusStage();
    },
    [focusStage, testMode],
  );

  const handleOpenPalette = useCallback(() => {
    setPaletteOpen(true);
  }, []);

  const handleCapsLockChange = useCallback((on: boolean) => {
    setCapsLockOn((prev) => (prev === on ? prev : on));
  }, []);

  const dimChrome = isTyping && settings.focusDim && !pointerActive && !paletteOpen;

  const totalWords = useMemo(() => (text ? text.split(" ").length : 0), [text]);
  const wordsTyped = useMemo(() => {
    const trimmed = inputState.typed.trim();
    return trimmed ? Math.min(totalWords, trimmed.split(/\s+/).length) : 0;
  }, [inputState.typed, totalWords]);

  const primaryMetricValue =
    testMode === "time"
      ? `${timeLeft}s`
      : testMode === "zen"
        ? `${elapsedSeconds}s`
        : `${wordsTyped}/${totalWords}`;

  return (
    <div
      className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full py-8 sm:py-14 px-4 sm:px-8"
      onMouseMove={() => {
        if (isTyping && !pointerActive) setPointerActive(true);
      }}
    >
      <div className="max-w-5xl mx-auto w-full">
        <PracticeMobileBar
          dimChrome={dimChrome}
          wordMode={wordMode}
          testMode={testMode}
          targetDuration={targetDuration}
          wordCountSetting={wordCountSetting}
          isMuted={settings.soundProfile === "off"}
          onToggleSound={handleToggleSound}
          onOpenPalette={handleOpenPalette}
        />

        <PracticeToolbar
          dimChrome={dimChrome}
          wordMode={wordMode}
          testMode={testMode}
          includePunctuation={includePunctuation}
          includeNumbers={includeNumbers}
          timerSetting={timerSetting}
          customTime={customTime}
          wordCountSetting={wordCountSetting}
          caretStyle={settings.caretStyle}
          isMuted={settings.soundProfile === "off"}
          onTogglePunctuation={handleTogglePunctuation}
          onToggleNumbers={handleToggleNumbers}
          onSelectTestMode={handleSelectTestMode}
          onSelectTimerSetting={handleSelectTimerSetting}
          onChangeCustomTime={setCustomTime}
          onSelectWordCount={handleSelectWordCount}
          onSelectCaretStyle={handleSelectCaretStyle}
          onToggleSound={handleToggleSound}
          onOpenPalette={handleOpenPalette}
        />

        {/* Compact inline telemetry strip & quiet language selector directly above the 3-line typing area */}
        <div
          data-testid="practice-telemetry"
          className="flex flex-wrap items-baseline justify-between gap-4 mb-4 font-mono tabular-nums"
        >
          <div className="flex flex-wrap items-baseline gap-4">
            <span
              data-testid="practice-primary-metric"
              className="text-2xl font-bold text-[#E04F16] dark:text-[#FF6B2B]"
            >
              {primaryMetricValue}
            </span>
            <span
              data-testid="practice-live-wpm"
              className="text-base font-semibold text-[var(--page-ink)]"
            >
              {wpm} wpm
            </span>
            <span
              data-testid="practice-live-acc"
              className="text-sm text-[var(--page-ink-muted)]"
            >
              {accuracy}%
            </span>
            {drillParam && (
              <span className="text-xs text-[#E04F16] dark:text-[#FF6B2B]">
                Drill: {drillParam.toUpperCase()}
              </span>
            )}
            {personalBest > 0 && (
              <span className="text-xs text-[var(--page-ink-muted)]">PB {personalBest}</span>
            )}
            {streakCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-[var(--page-ink-muted)]">
                <Flame className="w-3.5 h-3.5 text-[#E04F16] dark:text-[#FF6B2B]" />
                {streakCount}d streak
              </span>
            )}
            {settings.difficulty !== "standard" && (
              <span className="text-xs text-amber-700 dark:text-[#F4D35E]">
                {settings.difficulty === "no-mistakes" ? "No Backspace" : "Strict Word"}
              </span>
            )}
          </div>

          <div
            data-testid="practice-language-selector"
            role="group"
            aria-label="Text language"
            className={`flex flex-wrap items-center gap-1 font-mono text-xs transition-opacity duration-300 ${
              dimChrome ? "opacity-25 hover:opacity-100" : "opacity-100"
            }`}
          >
            {TYPING_CONTENT_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleSelectLanguage(mode)}
                disabled={testMode === "quote"}
                aria-pressed={wordMode === mode}
                className={`px-2 py-1 rounded-md capitalize transition-colors ${
                  wordMode === mode
                    ? "text-[#E04F16] dark:text-[#FF6B2B] font-semibold"
                    : "text-[var(--page-ink-muted)] hover:text-[var(--page-ink)]"
                } ${testMode === "quote" ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {capsLockOn && (
          <div className="mb-3 rounded-xl flex items-center gap-2 text-[#171510] border border-[#171510]/20 bg-[#F4D35E] px-4 py-2 font-mono text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" /> Caps Lock is on
          </div>
        )}
        {modeNotice && (
          <div
            role="status"
            className="mb-3 rounded-xl flex items-center gap-2 border border-[var(--page-border)] bg-[var(--card-surface)] text-[var(--page-ink)] px-4 py-2 font-mono text-xs"
          >
            <AlertCircle className="w-4 h-4 text-[#E04F16] dark:text-[#FF6B2B] shrink-0" />
            {modeNotice}
          </div>
        )}
        {challengeError && (
          <p role="alert" className="mb-3 font-mono text-xs text-red-700 dark:text-red-400 font-semibold">
            {challengeError}
          </p>
        )}

        <TypingStage
          text={text}
          typed={inputState.typed}
          caretStyle={settings.caretStyle}
          smoothCaret={settings.smoothCaret}
          isActive={isTyping}
          isFocused={isStageFocused}
          onFocusChange={setIsStageFocused}
          blurDisabled={paletteOpen}
          onCharacter={handleCharacter}
          onBackspace={handleBackspace}
          onRestart={initPractice}
          onOpenPalette={handleOpenPalette}
          onCapsLockChange={handleCapsLockChange}
          textareaRef={textareaRef}
        />

        {quoteAttribution && (
          <p className="mt-3 text-right font-mono text-xs text-[var(--page-ink-muted)]">
            {quoteAttribution}
          </p>
        )}

        <div
          className={`mt-8 flex flex-col items-center gap-3 text-[var(--page-ink-muted)] font-mono text-xs transition-opacity duration-300 ${
            dimChrome ? "opacity-25" : "opacity-100"
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={initPractice}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[var(--page-ink)] hover:text-[#E04F16] dark:hover:text-[#FF6B2B] hover:bg-[var(--card-surface-alt)] font-medium transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart
            </button>
            {testMode === "zen" && isTyping && (
              <button
                type="button"
                onClick={finishPractice}
                className="px-4 py-2 rounded-lg bg-[#FF6B2B] text-[#171510] font-semibold hover:bg-[#FF844D] transition-colors cursor-pointer"
              >
                Finish Zen Run
              </button>
            )}
          </div>
          <p className="hidden sm:flex items-center justify-center flex-wrap gap-1.5 text-center">
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--card-surface-alt)] border border-[var(--page-border)] text-[var(--page-ink)]">
              Tab
            </kbd>
            <span>+</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--card-surface-alt)] border border-[var(--page-border)] text-[var(--page-ink)]">
              Enter
            </kbd>
            <span>to restart ·</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--card-surface-alt)] border border-[var(--page-border)] text-[var(--page-ink)]">
              Esc
            </kbd>
            <span>or</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--card-surface-alt)] border border-[var(--page-border)] text-[var(--page-ink)]">
              Ctrl+K
            </kbd>
            <span>for options</span>
          </p>
        </div>

        <PracticeGuideSection dimChrome={dimChrome} />
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={handleClosePalette}
        testMode={testMode}
        onSelectTestMode={handleSelectTestMode}
        contentMode={wordMode}
        onSelectContentMode={(mode) => {
          setWordMode(mode);
          trackEvent("mode_select", mode);
        }}
        settings={settings}
        onUpdateSettings={updateSettings}
        onRestart={initPractice}
      />
    </div>
  );
}
