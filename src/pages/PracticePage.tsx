import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  type TestMode,
  type TypingSettings,
} from "@/lib/typing/client-metrics";
import { CommandPalette } from "@/components/typing/CommandPalette";
import { TypingStage } from "@/components/typing/TypingStage";
import { StarburstMark } from "@/components/TactileMotifs";

const TIME_OPTIONS = [15, 30, 60, 120] as const;
const WORD_COUNT_OPTIONS = [10, 25, 50, 100] as const;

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

  useEffect(() => { inputStateRef.current = inputState; }, [inputState]);
  useEffect(() => { textRef.current = text; }, [text]);
  useEffect(() => { startTimeRef.current = startTime; }, [startTime]);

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

  useEffect(() => () => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, []);

  const targetDuration = useMemo(
    () => Math.max(15, Math.min(120, timerSetting === "custom" ? customTime : parseInt(timerSetting, 10) || 60)),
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
        const targetChars = [...new Set(drillParam.toLowerCase().replace(/[^a-z0-9]/g, "").split(""))];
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

    const elapsedMs = startTimeRef.current ? Math.max(100, Date.now() - startTimeRef.current) : 1000;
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
      setWpm(liveWpm);
      setElapsedSeconds(elapsedWholeSec);

      if (testMode === "time") {
        setTimeLeft(Math.max(0, targetDuration - elapsedWholeSec));
      }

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

  // Global auto-focus and Ctrl/Cmd+K command palette shortcut.
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (paletteOpen) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length > 1) return;
      textareaRef.current?.focus();
    };
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => document.removeEventListener("keydown", handleGlobalKeyDown);
  }, [paletteOpen]);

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

      if (startTimeRef.current) {
        setWpm(computeNetWpm(correctTyped, Date.now() - startTimeRef.current));
      }

      const isBoundedRun = Boolean(challengeIdRef.current) || testMode === "words" || testMode === "quote";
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

  const dimChrome = isTyping && settings.focusDim && !pointerActive && !paletteOpen;

  return (
    <div
      className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full py-8 md:py-14 px-5 md:px-10"
      onMouseMove={() => {
        if (isTyping && !pointerActive) setPointerActive(true);
      }}
    >
      <div className="max-w-5xl mx-auto">
        {/* Header & Live Telemetry Tickets */}
        <div
          className={`flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-6 transition-opacity duration-300 ${
            dimChrome ? "opacity-30" : "opacity-100"
          }`}
        >
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#FF6B2B] font-bold mb-2">
              <StarburstMark className="w-4 h-4 text-[#FF6B2B]" />
              {drillParam ? `Targeted Drill: ${drillParam.toUpperCase()}` : "Typing Dashboard"}
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold uppercase tracking-tight">
              Typing Practice
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--page-ink-muted)]">
              {streakCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[#FF6B2B] font-semibold">
                  <Flame className="w-3.5 h-3.5" /> {streakCount}-day streak
                </span>
              )}
              {personalBest > 0 && (
                <span className="inline-flex items-center gap-1 text-[var(--page-ink)] font-semibold">
                  PB {personalBest} WPM
                </span>
              )}
              {settings.difficulty !== "standard" && (
                <span className="text-amber-600 dark:text-[#F4D35E] font-semibold">
                  Rule: {settings.difficulty === "no-mistakes" ? "No Backspace" : "Strict Word"}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-stretch gap-3 font-mono tabular-nums">
            <div className="rounded-2xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] px-5 py-3 shadow-lg flex flex-col items-center min-w-[82px]">
              <span className="text-[10px] uppercase tracking-widest text-[#EAE0C4]/70 mb-0.5">WPM</span>
              <span className="text-2xl font-bold text-[#FF6B2B]">{wpm}</span>
            </div>
            <div className="rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] px-5 py-3 shadow-md flex flex-col items-center min-w-[82px]">
              <span className="text-[10px] uppercase tracking-widest text-[var(--page-ink-muted)] mb-0.5">ACC</span>
              <span className="text-2xl font-bold">{accuracy}%</span>
            </div>
            <div className="rounded-2xl bg-[#F4D35E] text-[#171510] px-5 py-3 shadow-lg flex flex-col items-center min-w-[82px]">
              <span className="text-[10px] uppercase tracking-widest text-[#171510]/70 mb-0.5">
                {testMode === "time" ? "TIME" : testMode === "zen" ? "ELAPSED" : "WORDS"}
              </span>
              <span className="text-2xl font-bold">
                {testMode === "time"
                  ? `${timeLeft}s`
                  : testMode === "zen"
                    ? `${elapsedSeconds}s`
                    : `${Math.min(
                        text.split(" ").length,
                        inputState.typed.trim() ? inputState.typed.trim().split(/\s+/).length : 0,
                      )}/${text.split(" ").length}`}
              </span>
            </div>
          </div>
        </div>

        {/* Mobile Compact Settings Trigger */}
        <div
          className={`flex sm:hidden items-center justify-between gap-2 mb-5 px-4 py-2.5 rounded-2xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] font-mono text-xs transition-opacity duration-300 ${
            dimChrome ? "opacity-25" : "opacity-100"
          }`}
        >
          <span>
            {wordMode} · {testMode === "time" ? `${targetDuration}s` : testMode === "words" ? `${wordCountSetting}w` : testMode}
          </span>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#FF6B2B] text-[#171510] font-bold cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Settings
          </button>
        </div>

        {/* Desktop Controls Bar */}
        <div
          className={`hidden sm:flex flex-wrap items-center justify-center gap-2.5 mb-6 font-mono text-xs bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-2.5 rounded-2xl w-fit max-w-full mx-auto shadow-lg transition-opacity duration-300 ${
            dimChrome ? "opacity-20 hover:opacity-100" : "opacity-100"
          }`}
        >
          {/* Test Mode */}
          <div className="flex items-center gap-1 bg-black/35 rounded-xl p-1">
            {(["time", "words", "quote", "zen"] as TestMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setTestMode(mode);
                  trackEvent("mode_select", mode);
                }}
                className={`px-3 py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                  testMode === mode ? "bg-[#F6EDD6] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="w-px h-6 bg-white/15" />

          {/* Language / Content Mode */}
          <div className="flex items-center gap-1 bg-black/35 rounded-xl p-1">
            {TYPING_CONTENT_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setWordMode(mode);
                  trackEvent("mode_select", mode);
                }}
                disabled={testMode === "quote"}
                className={`px-3 py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                  wordMode === mode ? "bg-[#FF6B2B] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                } ${testMode === "quote" ? "opacity-40 cursor-not-allowed" : ""}`}
              >
                {mode}
              </button>
            ))}
          </div>

          {testMode !== "quote" && wordMode === "english" && (
            <>
              <div className="w-px h-6 bg-white/15" />
              <div className="flex items-center gap-1 bg-black/35 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setIncludePunctuation(!includePunctuation)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    includePunctuation ? "bg-[#F4D35E] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                  }`}
                >
                  @ punc
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeNumbers(!includeNumbers)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    includeNumbers ? "bg-[#F4D35E] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                  }`}
                >
                  # num
                </button>
              </div>
            </>
          )}

          {testMode === "time" && (
            <>
              <div className="w-px h-6 bg-white/15" />
              <div className="flex items-center gap-1 bg-black/35 rounded-xl p-1">
                {TIME_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTimerSetting(String(t))}
                    className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      timerSetting === String(t) ? "bg-[#F6EDD6] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                    }`}
                  >
                    {t}s
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setTimerSetting("custom")}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    timerSetting === "custom" ? "bg-[#F6EDD6] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                  }`}
                >
                  custom
                </button>
              </div>
              {timerSetting === "custom" && (
                <input
                  type="number"
                  value={customTime}
                  min={15}
                  max={120}
                  aria-label="Custom timer seconds"
                  onChange={(e) => setCustomTime(Math.max(15, Math.min(120, parseInt(e.target.value, 10) || 60)))}
                  className="bg-white/10 border border-white/20 px-2.5 py-1.5 outline-none focus:border-[#FF6B2B] w-16 text-center rounded-xl text-[#F6EDD6]"
                />
              )}
            </>
          )}

          {testMode === "words" && (
            <>
              <div className="w-px h-6 bg-white/15" />
              <div className="flex items-center gap-1 bg-black/35 rounded-xl p-1">
                {WORD_COUNT_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setWordCountSetting(count)}
                    className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      wordCountSetting === count ? "bg-[#F6EDD6] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="w-px h-6 bg-white/15" />

          {/* Cursor Style (saved in local preference cookie) */}
          <div className="flex items-center gap-1 bg-black/35 rounded-xl p-1" role="group" aria-label="Cursor style">
            <button
              type="button"
              onClick={() => updateSettings({ caretStyle: "bar" })}
              aria-pressed={settings.caretStyle === "bar"}
              title="Vertical line cursor"
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                settings.caretStyle === "bar" ? "bg-[#F6EDD6] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
              }`}
            >
              | line
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ caretStyle: "underline" })}
              aria-pressed={settings.caretStyle === "underline"}
              title="Underline dash cursor"
              className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                settings.caretStyle === "underline" ? "bg-[#F6EDD6] text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
              }`}
            >
              _ underline
            </button>
          </div>

          <div className="w-px h-6 bg-white/15" />

          <button
            type="button"
            onClick={() =>
              updateSettings({ soundProfile: settings.soundProfile === "off" ? "tactile" : "off" })
            }
            aria-label={settings.soundProfile === "off" ? "Enable keystroke sound" : "Mute keystroke sound"}
            className="p-2 rounded-lg text-[#EAE0C4]/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            {settings.soundProfile === "off" ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#FF6B2B]" />}
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command palette"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#EAE0C4]/85 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Options
          </button>
        </div>

        {capsLockOn && (
          <div className="mb-3 rounded-2xl flex items-center gap-2 text-[#171510] border border-[#171510]/20 bg-[#F4D35E] px-4 py-2.5 font-mono text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" /> Caps Lock is on
          </div>
        )}
        {modeNotice && (
          <div role="status" className="mb-3 rounded-2xl flex items-center gap-2 text-[#F6EDD6] border border-[#FF6B2B]/40 bg-[#171510] px-4 py-2.5 font-mono text-xs">
            <AlertCircle className="w-4 h-4 text-[#FF6B2B] shrink-0" /> {modeNotice}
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
          onCharacter={handleCharacter}
          onBackspace={handleBackspace}
          onRestart={initPractice}
          onOpenPalette={() => setPaletteOpen(true)}
          onCapsLockChange={setCapsLockOn}
          textareaRef={textareaRef}
        />

        {quoteAttribution && (
          <p className="mt-3 text-right font-mono text-xs text-[var(--page-ink-muted)]">
            {quoteAttribution}
          </p>
        )}

        <div
          className={`mt-5 flex flex-wrap justify-between items-center gap-4 text-[var(--page-ink-muted)] font-mono text-xs transition-opacity duration-300 ${
            dimChrome ? "opacity-25" : "opacity-100"
          }`}
        >
          <span>Tap or type directly to start on desktop, tablet, or mobile.</span>
          <div className="flex flex-wrap items-center gap-4">
            {testMode === "zen" && isTyping && (
              <button
                type="button"
                onClick={finishPractice}
                className="px-3.5 py-1.5 rounded-full bg-[#FF6B2B] text-[#171510] font-bold hover:bg-[#FF844D] cursor-pointer"
              >
                Finish Zen Run
              </button>
            )}
            <button
              type="button"
              onClick={initPractice}
              className="inline-flex items-center gap-1.5 text-[var(--page-ink)] hover:text-[#FF6B2B] font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart
            </button>
            <span className="hidden sm:inline">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6]">Tab</kbd> +{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6]">Enter</kbd> restart ·{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6]">Esc</kbd> options
            </span>
          </div>
        </div>

        {/* Below-the-fold formula & shortcut reference (aids users & search comprehension) */}
        <section
          aria-labelledby="practice-guide-heading"
          className={`mt-14 pt-10 border-t border-[var(--page-border)] grid grid-cols-1 md:grid-cols-2 gap-8 transition-opacity duration-300 ${
            dimChrome ? "opacity-20" : "opacity-100"
          }`}
        >
          <div>
            <h2 id="practice-guide-heading" className="text-xl font-bold tracking-tight mb-3">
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
            <h2 className="text-xl font-bold tracking-tight mb-3">
              Keyboard shortcuts
            </h2>
            <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm font-mono">
              <dt className="text-[var(--page-ink)] font-semibold">Tab + Enter</dt>
              <dd className="text-[var(--page-ink-muted)]">Instant restart</dd>
              <dt className="text-[var(--page-ink)] font-semibold">Esc / Ctrl+K</dt>
              <dd className="text-[var(--page-ink-muted)]">Open command palette</dd>
              <dt className="text-[var(--page-ink)] font-semibold">Backspace</dt>
              <dd className="text-[var(--page-ink-muted)]">Fix active error (Standard)</dd>
              <dt className="text-[var(--page-ink)] font-semibold">Shift + Enter</dt>
              <dd className="text-[var(--page-ink-muted)]">Retry from Results screen</dd>
            </dl>
          </div>
        </section>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => {
          setPaletteOpen(false);
          setTimeout(() => textareaRef.current?.focus(), 0);
        }}
        testMode={testMode}
        onSelectTestMode={(mode) => {
          setTestMode(mode);
          trackEvent("mode_select", mode);
        }}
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
