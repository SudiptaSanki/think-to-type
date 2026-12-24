import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  Gauge,
  RotateCcw,
  Share2,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { sound } from "@/lib/sound";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import {
  persistLifetimeXp,
  recordLocalRun,
} from "@/lib/typing/client-metrics";

interface TypingResults {
  runId?: string;
  modeKey?: string;
  testMode?: "time" | "words" | "quote" | "zen";
  contentMode?: string;
  wpm: number;
  accuracy: number;
  trueAccuracy?: number;
  consistency: number;
  rawSpeed: number;
  timeTaken: number;
  charsTyped: number;
  wordsTyped: number;
  correctChars: number;
  incorrectChars: number;
  extraChars?: number;
  missedChars?: number;
  wpmHistory?: number[];
  rawHistory?: number[];
  errorHistory?: number[];
  missedKeys?: Record<string, number>;
  difficulty?: string;
  completedAt?: string;
  typedText?: string;
  challengeId?: string | null;
  idempotencyKey?: string | null;
}

export function ResultsPage() {
  usePageMeta({
    title: "Test Results | Think to Type",
    description: "Review your net WPM, raw speed, accuracy, consistency, and missed-key breakdown.",
    path: "/results",
    noindex: true,
  });
  const navigate = useNavigate();
  const [results, setResults] = useState<TypingResults | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPersonalBest, setIsPersonalBest] = useState(false);
  const [streakCount, setStreakCount] = useState(0);
  const [lifetimeXp, setLifetimeXp] = useState(0);
  const [scoreStatus, setScoreStatus] = useState<
    "pending" | "saved" | "error" | "unauthorized" | "guest"
  >("pending");
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const xpBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("typingResults");
    if (!saved) {
      setLoaded(true);
      return;
    }

    try {
      const parsed = JSON.parse(saved) as TypingResults;
      if (typeof parsed.wpm !== "number" || typeof parsed.accuracy !== "number") {
        setLoaded(true);
        return;
      }

      const normalized: TypingResults = {
        ...parsed,
        extraChars: parsed.extraChars ?? 0,
        missedChars: parsed.missedChars ?? 0,
        wpmHistory:
          parsed.wpmHistory && parsed.wpmHistory.length > 0
            ? parsed.wpmHistory
            : [Math.round(parsed.wpm * 0.8), parsed.wpm],
        rawHistory:
          parsed.rawHistory && parsed.rawHistory.length > 0
            ? parsed.rawHistory
            : (parsed.wpmHistory ?? [parsed.wpm]).map((w) => w + 2),
        errorHistory:
          parsed.errorHistory && parsed.errorHistory.length > 0
            ? parsed.errorHistory
            : (parsed.wpmHistory ?? [parsed.wpm]).map(() => 0),
      };
      setResults(normalized);
      setLoaded(true);

      const runId = normalized.runId ?? normalized.completedAt ?? `${normalized.wpm}-${normalized.charsTyped}`;
      const modeKey = normalized.modeKey ?? `time:${normalized.timeTaken}:${normalized.difficulty ?? "standard"}`;
      const recorded = recordLocalRun({
        runId,
        modeKey,
        testMode: normalized.testMode ?? "time",
        contentMode: normalized.contentMode ?? normalized.difficulty ?? "english",
        wpm: normalized.wpm,
        rawSpeed: normalized.rawSpeed,
        accuracy: normalized.accuracy,
        consistency: normalized.consistency,
        timeTaken: normalized.timeTaken,
        correctChars: normalized.correctChars,
        incorrectChars: normalized.incorrectChars,
        extraChars: normalized.extraChars ?? 0,
        missedChars: normalized.missedChars ?? 0,
        completedAt: normalized.completedAt ?? new Date().toISOString(),
      });
      setIsPersonalBest(recorded.isPersonalBest);
      setStreakCount(recorded.streak.count);

      const earnedXp = Math.max(
        25,
        Math.round(normalized.wpm * (normalized.accuracy / 100) * (Math.max(15, normalized.timeTaken) / 30) * 8),
      );
      setLifetimeXp(persistLifetimeXp(runId, earnedXp));

      sound.playSuccess(600);

      if (
        typeof normalized.challengeId !== "string" ||
        typeof normalized.typedText !== "string" ||
        typeof normalized.idempotencyKey !== "string"
      ) {
        setScoreStatus("guest");
        return;
      }

      fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeId: normalized.challengeId,
          typedText: normalized.typedText,
          idempotencyKey: normalized.idempotencyKey,
        }),
      })
        .then(async (res) => {
          if (res.ok) {
            const data = (await res.json()) as {
              score?: {
                wpm: number;
                accuracy: number;
                correctChars: number;
                incorrectChars: number;
                missedChars: number;
                durationMs: number;
              };
              newAchievements?: string[];
            };
            if (data.score) {
              setResults((previous) =>
                previous
                  ? {
                      ...previous,
                      wpm: data.score!.wpm,
                      accuracy: data.score!.accuracy,
                      charsTyped: data.score!.correctChars + data.score!.incorrectChars,
                      correctChars: data.score!.correctChars,
                      incorrectChars: data.score!.incorrectChars,
                      missedChars: data.score!.missedChars,
                      timeTaken: Math.round(data.score!.durationMs / 1_000),
                    }
                  : previous,
              );
            }
            setScoreStatus("saved");
            if (data.newAchievements && data.newAchievements.length > 0) {
              setNewBadges(data.newAchievements);
              sound.playLevelUp();
            }
          } else if (res.status === 401 || res.status === 403) {
            setScoreStatus("unauthorized");
          } else {
            setScoreStatus("error");
          }
        })
        .catch(() => {
          setScoreStatus("error");
        });
    } catch {
      setLoaded(true);
    }
  }, []);

  // Keyboard shortcut: Shift+Enter only (never hijack browser Ctrl+R refresh).
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key === "Enter") {
        e.preventDefault();
        navigate("/practice");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  const tierInfo = useMemo(() => {
    const w = results?.wpm ?? 0;
    if (w >= 120) return { title: "Rapid", tier: "S+" };
    if (w >= 90) return { title: "Sharp", tier: "S" };
    if (w >= 70) return { title: "Steady", tier: "A" };
    if (w >= 50) return { title: "Fluid", tier: "B" };
    if (w >= 30) return { title: "Builder", tier: "C" };
    return { title: "Warmup", tier: "D" };
  }, [results]);

  const xpInfo = useMemo(() => {
    if (!results) return { xpEarned: 0, currentLevel: 1, levelTitle: "Key Runner", xpProgress: 0, xpRequired: 80 };
    const earned = Math.max(
      25,
      Math.round(results.wpm * (results.accuracy / 100) * (Math.max(15, results.timeTaken) / 30) * 8),
    );
    const total = Math.max(earned, lifetimeXp);
    const lvl = Math.floor(Math.sqrt(total / 80)) + 1;
    const base = Math.pow(lvl - 1, 2) * 80;
    const next = Math.pow(lvl, 2) * 80;
    let title = "Key Runner";
    if (lvl >= 10) title = "Grandmaster Typist";
    else if (lvl >= 7) title = "Precision Specialist";
    else if (lvl >= 4) title = "Senior Typist";
    else if (lvl >= 2) title = "Steady Runner";
    return {
      xpEarned: earned,
      currentLevel: lvl,
      levelTitle: title,
      xpProgress: Math.max(0, total - base),
      xpRequired: Math.max(1, next - base),
    };
  }, [results, lifetimeXp]);

  const missedEntries = useMemo(() => {
    if (!results?.missedKeys) return [];
    return Object.entries(results.missedKeys)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [results]);

  const drillChars = useMemo(
    () => missedEntries.map(([ch]) => ch).join("").replace(/\s+/g, "").slice(0, 5),
    [missedEntries],
  );

  const chartData = useMemo(() => {
    const history = results?.wpmHistory && results.wpmHistory.length > 0 ? results.wpmHistory : [results?.wpm ?? 0];
    const rawHist = results?.rawHistory && results.rawHistory.length > 0 ? results.rawHistory : history.map((w) => w + 2);
    const errHist = results?.errorHistory && results.errorHistory.length > 0 ? results.errorHistory : history.map(() => 0);

    const maxWpm = Math.max(80, ...rawHist, (results?.wpm ?? 0) + 10);
    const maxErrors = Math.max(5, ...errHist);
    const width = 800;
    const height = 200;
    const paddingX = 40;
    const paddingY = 20;

    const points = history.map((val, idx) => {
      const x = (idx / Math.max(1, history.length - 1)) * (width - paddingX * 2) + paddingX;
      const y = height - paddingY - (val / maxWpm) * (height - paddingY * 2);
      const rawVal = rawHist[idx] ?? val;
      const rawY = height - paddingY - (rawVal / maxWpm) * (height - paddingY * 2);
      const errVal = errHist[idx] ?? 0;
      const errY = height - paddingY - (errVal / maxErrors) * (height - paddingY * 2);
      const burstVal = Math.max(...history.slice(0, idx + 1));
      return { x, y, val, sec: idx + 1, rawY, rawVal, errY, errVal, burstVal, idx };
    });

    const wpmPathD = points.reduce((acc, pt, i) => (i === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`), "");
    const rawPathD = points.reduce((acc, pt, i) => (i === 0 ? `M ${pt.x},${pt.rawY}` : `${acc} L ${pt.x},${pt.rawY}`), "");
    const areaD = points.length > 0
      ? `${wpmPathD} L ${points[points.length - 1].x},${height - paddingY} L ${points[0].x},${height - paddingY} Z`
      : "";

    return { points, wpmPathD, rawPathD, areaD, maxWpm, maxErrors, height, width, paddingX, paddingY };
  }, [results]);

  // Apply dynamic width and tooltip coordinates via CSSOM (strict style-src 'self' CSP compliance).
  useEffect(() => {
    if (xpBarRef.current) {
      xpBarRef.current.style.width = `${Math.min(100, Math.round((xpInfo.xpProgress / xpInfo.xpRequired) * 100))}%`;
    }
  }, [xpInfo]);

  useEffect(() => {
    if (tooltipRef.current && hoveredIndex !== null && chartData.points[hoveredIndex]) {
      const pt = chartData.points[hoveredIndex];
      const clampedLeft = Math.max(18, Math.min(82, (pt.x / chartData.width) * 100));
      tooltipRef.current.style.left = `${clampedLeft}%`;
      tooltipRef.current.style.top = `${Math.max(16, (pt.y / chartData.height) * 100)}%`;
    }
  }, [hoveredIndex, chartData]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * chartData.width;
    let nearestIdx = 0;
    let minDistance = Infinity;
    chartData.points.forEach((pt, i) => {
      const dist = Math.abs(pt.x - svgX);
      if (dist < minDistance) {
        minDistance = dist;
        nearestIdx = i;
      }
    });
    setHoveredIndex(nearestIdx);
  };

  const handleShare = () => {
    if (!results) return;
    const shareText = `Think to Type Score\nSpeed: ${results.wpm} WPM (Raw: ${results.rawSpeed})\nAccuracy: ${results.accuracy}%\nRank: ${tierInfo.tier} ${tierInfo.title}\nhttps://thinktotype.pages.dev/practice`;
    void navigator.clipboard.writeText(shareText);
    setCopied(true);
    sound.playSuccess(750);
    setTimeout(() => setCopied(false), 2500);
  };

  if (loaded && !results) {
    return (
      <div className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full px-5 sm:px-8 py-16 sm:py-24">
        <div className="max-w-lg mx-auto rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] p-8 sm:p-10 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--page-ink)] mb-3">
            No test results yet
          </h1>
          <p className="text-sm text-[var(--page-ink-muted)] mb-7">
            Complete a typing test to view your net speed, accuracy, consistency, and velocity chart.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/practice"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF6B2B] text-[#171510] text-sm font-semibold hover:bg-[#FF844D] transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Start typing test
            </Link>
            <Link
              to="/learn"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--page-border)] bg-[var(--card-surface-alt)] text-sm font-medium text-[var(--page-ink)] hover:border-[#FF6B2B] transition-colors"
            >
              Browse lessons
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!results) return null;

  const peakWpm = Math.max(...(results.wpmHistory && results.wpmHistory.length > 0 ? results.wpmHistory : [results.wpm]));
  const topMissedKeys = missedEntries.slice(0, 5);

  return (
    <div className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-10">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--page-ink)]">
              Test results
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[var(--page-ink-muted)]">
              <span>{results.testMode ?? "time"} · {results.contentMode ?? results.difficulty ?? "standard"}</span>
              <span className="text-[var(--page-ink)] font-medium">
                Rank {tierInfo.tier} {tierInfo.title}
              </span>
              {isPersonalBest && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-[#F4D35E]">
                  <Trophy className="w-3.5 h-3.5" /> Personal best
                </span>
              )}
              {streakCount > 0 && (
                <span className="inline-flex items-center gap-1 font-medium text-[#C2410C] dark:text-[#F4D35E]">
                  <Flame className="w-3.5 h-3.5" /> {streakCount}-day streak
                </span>
              )}
            </div>
          </div>

          <div className="font-mono text-xs">
            {scoreStatus === "saved" && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-[#4ADE80]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Saved to leaderboard
                  {newBadges.length > 0 ? ` · Unlocked: ${newBadges.join(", ")}` : ""}
                </span>
              </span>
            )}
            {scoreStatus === "guest" && (
              <span className="text-[var(--page-ink-muted)]">
                Saved locally in your browser
              </span>
            )}
            {scoreStatus === "unauthorized" && (
              <span className="text-amber-700 dark:text-amber-400">
                Log in and claim a username to save scores.
              </span>
            )}
            {scoreStatus === "error" && (
              <span role="alert" className="text-red-700 dark:text-red-400">
                Score could not be saved. Reload to retry.
              </span>
            )}
          </div>
        </header>

        <section
          aria-label="Primary metrics"
          data-testid="results-metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6"
        >
          <div className="rounded-2xl bg-[#FF6B2B] text-[#171510] p-4 sm:p-5 flex flex-col justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[#171510]/85 mb-2">
              <Gauge className="w-3.5 h-3.5 shrink-0" /> Net speed
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {results.wpm}
              </span>
              <span className="font-mono text-xs font-semibold">wpm</span>
            </div>
            <span className="font-mono text-[11px] text-[#171510]/75 mt-2">
              5 chars per word
            </span>
          </div>

          <div className="rounded-2xl bg-[#FFFDF7] text-[#171510] border border-[var(--page-border)] p-4 sm:p-5 flex flex-col justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[#171510]/75 mb-2">
              <Activity className="w-3.5 h-3.5 text-[#E04F16] shrink-0" /> Accuracy
            </span>
            <div className="flex items-baseline gap-0.5">
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {results.accuracy}
              </span>
              <span className="font-mono text-sm font-semibold">%</span>
            </div>
            <span className="font-mono text-[11px] text-[#171510]/70 mt-2 tabular-nums">
              {results.trueAccuracy !== undefined && results.trueAccuracy !== results.accuracy
                ? `Keystroke: ${results.trueAccuracy}%`
                : `${results.correctChars} ok / ${results.incorrectChars} err`}
            </span>
          </div>

          <div className="rounded-2xl bg-[#F4D35E] text-[#171510] p-4 sm:p-5 flex flex-col justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[#171510]/85 mb-2">
              <Zap className="w-3.5 h-3.5 shrink-0" /> Consistency
            </span>
            <div className="flex items-baseline gap-0.5">
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {results.consistency}
              </span>
              <span className="font-mono text-sm font-semibold">%</span>
            </div>
            <span className="font-mono text-[11px] text-[#171510]/75 mt-2">
              Cadence stability
            </span>
          </div>

          <div className="rounded-2xl bg-[var(--card-surface)] text-[var(--page-ink)] border border-[var(--page-border)] p-4 sm:p-5 flex flex-col justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              <Clock className="w-3.5 h-3.5 text-[#E04F16] dark:text-[#FF6B2B] shrink-0" /> Raw speed
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                {results.rawSpeed}
              </span>
              <span className="font-mono text-xs font-semibold text-[var(--page-ink-muted)]">wpm</span>
            </div>
            <span className="font-mono text-[11px] text-[var(--page-ink-muted)] mt-2">
              Gross speed
            </span>
          </div>
        </section>

        <section
          aria-label="Velocity chart"
          className="rounded-2xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-4 sm:p-5 mb-6"
        >
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-sm font-medium text-[#F6EDD6]">
              Velocity over time
            </h2>
            <span className="font-mono text-xs text-[#F4D35E] tabular-nums">
              Peak: {peakWpm} WPM
            </span>
          </div>

          <div className="relative w-full h-[190px] sm:h-[210px] rounded-xl bg-[#121318] border border-white/10 overflow-visible">
            {hoveredIndex !== null && chartData.points[hoveredIndex] && (
              <div
                ref={tooltipRef}
                className="absolute z-10 bg-[#1C1E25] border border-white/15 text-[#F3F1EC] rounded-lg shadow-xl px-3.5 py-2.5 pointer-events-none transform -translate-x-1/2 -translate-y-[115%]"
              >
                <div className="flex gap-5 font-mono text-[11px] mb-1 tabular-nums">
                  <div className="flex flex-col">
                    <span className="text-[#9196A1] text-[10px]">WPM</span>
                    <span className="text-[#FF6B2B] font-bold text-base">{chartData.points[hoveredIndex].val}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[#9196A1] text-[10px]">Raw</span>
                    <span className="text-[#F3F1EC] font-bold text-base">{chartData.points[hoveredIndex].rawVal}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[#9196A1] text-[10px]">Errors</span>
                    <span className="text-[#F87171] font-bold text-base">{chartData.points[hoveredIndex].errVal}</span>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-white/10 font-mono text-[10px] text-[#9196A1] text-center tabular-nums">
                  {chartData.points[hoveredIndex].sec}s · Peak {chartData.points[hoveredIndex].burstVal} WPM
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartData.width} ${chartData.height}`}
              className="w-full h-full"
              preserveAspectRatio="none"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              <defs>
                <linearGradient id="velocityGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--sig)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--sig)" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <line x1={chartData.paddingX} y1={chartData.paddingY} x2={chartData.width - chartData.paddingX} y2={chartData.paddingY} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
              <line x1={chartData.paddingX} y1={chartData.height / 2} x2={chartData.width - chartData.paddingX} y2={chartData.height / 2} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
              <line x1={chartData.paddingX} y1={chartData.height - chartData.paddingY} x2={chartData.width - chartData.paddingX} y2={chartData.height - chartData.paddingY} stroke="rgba(255,255,255,0.06)" strokeDasharray="4 4" />
              {hoveredIndex !== null && chartData.points[hoveredIndex] && (
                <line x1={chartData.points[hoveredIndex].x} y1={chartData.paddingY} x2={chartData.points[hoveredIndex].x} y2={chartData.height - chartData.paddingY} stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
              )}
              <text x={chartData.paddingX - 10} y={chartData.paddingY + 4} textAnchor="end" className="fill-[#9196A1] font-mono text-[10px]">{chartData.maxWpm}</text>
              <text x={chartData.paddingX - 10} y={chartData.height / 2 + 4} textAnchor="end" className="fill-[#9196A1] font-mono text-[10px]">{Math.round(chartData.maxWpm / 2)}</text>
              <text x={chartData.paddingX - 10} y={chartData.height - chartData.paddingY + 4} textAnchor="end" className="fill-[#9196A1] font-mono text-[10px]">0</text>
              {chartData.areaD && <path d={chartData.areaD} fill="url(#velocityGradient)" />}
              {chartData.rawPathD && <path d={chartData.rawPathD} fill="none" stroke="#52525B" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />}
              {chartData.wpmPathD && (
                <motion.path d={chartData.wpmPathD} fill="none" stroke="var(--sig)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: "easeOut" }} />
              )}
              {chartData.points.map((pt, i) =>
                pt.errVal > 0 ? <circle key={`err-${i}`} cx={pt.x} cy={pt.errY} r="2.5" className="fill-red-500" /> : null,
              )}
              {chartData.points.map((pt, i) => (
                <circle key={`pts-${i}`} cx={pt.x} cy={pt.y} r={hoveredIndex === i ? "4" : "2"} className={hoveredIndex === i ? "fill-primary" : "fill-primary opacity-60"} />
              ))}
            </svg>
          </div>
        </section>

        <section
          aria-label="Run details"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"
        >
          <div className="rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              Characters
            </span>
            <p className="font-mono text-base sm:text-lg font-semibold tracking-tight tabular-nums">
              {results.correctChars} / {results.incorrectChars} / {results.extraChars ?? 0} / {results.missedChars ?? 0}
            </p>
            <span className="font-mono text-[11px] text-[var(--page-ink-muted)] mt-2">
              ok / err / extra / miss
            </span>
          </div>

          <div className="rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              Time & words
            </span>
            <p className="font-mono text-base sm:text-lg font-semibold tracking-tight tabular-nums">
              {results.timeTaken}s · {results.wordsTyped} words
            </p>
            <span className="font-mono text-[11px] text-[var(--page-ink-muted)] mt-2 tabular-nums">
              {results.charsTyped} chars typed
            </span>
          </div>

          <div className="rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              Missed keys
            </span>
            {topMissedKeys.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {topMissedKeys.map(([ch, count]) => (
                  <span
                    key={ch}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--page-border)] bg-[var(--card-surface-alt)] px-2 py-0.5 font-mono text-xs tabular-nums"
                  >
                    <span className="font-semibold text-red-700 dark:text-[#F87171]">
                      {ch === " " ? "SPC" : ch}
                    </span>
                    <span className="text-[var(--page-ink-muted)]">{count}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--page-ink-muted)]">
                No missed keys
              </p>
            )}
            <span className="font-mono text-[11px] text-[var(--page-ink-muted)] mt-2">
              {topMissedKeys.length > 0 ? "Top misses" : "Clean keystrokes"}
            </span>
          </div>

          <div
            data-testid="session-xp-card"
            className="rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] p-4 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--page-ink-muted)]">
                <TrendingUp className="w-3.5 h-3.5 text-[#E04F16] dark:text-[#FF6B2B] shrink-0" />
                Session XP
              </span>
              <span className="font-mono text-xs font-semibold text-[#C2410C] dark:text-[#F4D35E] tabular-nums">
                +{xpInfo.xpEarned} XP
              </span>
            </div>
            <p className="text-sm sm:text-base font-semibold tracking-tight text-[var(--page-ink)]">
              Level {xpInfo.currentLevel} · {xpInfo.levelTitle}
            </p>
            <div className="mt-2">
              <div className="w-full h-1.5 rounded-full bg-[var(--page-bg-muted)] overflow-hidden mb-1">
                <div ref={xpBarRef} className="h-full bg-[#FF6B2B] rounded-full transition-[width] duration-300" />
              </div>
              <span className="block font-mono text-[11px] text-[var(--page-ink-muted)] tabular-nums">
                {xpInfo.xpProgress} / {xpInfo.xpRequired} XP
              </span>
            </div>
          </div>
        </section>

        <nav aria-label="Result actions" className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1">
          <Link
            to="/practice"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF6B2B] text-[#171510] text-sm font-semibold hover:bg-[#FF844D] transition-colors"
          >
            <RotateCcw className="w-4 h-4" /> Next test
          </Link>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--page-border)] bg-[var(--card-surface)] text-sm font-medium text-[var(--page-ink)] hover:border-[#FF6B2B] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700 dark:text-[#4ADE80]" /> : <Share2 className="w-4 h-4" />}
            {copied ? "Copied score" : "Share score"}
          </button>
          {drillChars && (
            <Link
              to={`/practice?drill=${encodeURIComponent(drillChars)}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F4D35E] text-[#171510] text-sm font-semibold hover:bg-[#ffe17c] transition-colors"
            >
              <Target className="w-4 h-4" /> Drill missed keys
            </Link>
          )}
          <Link
            to="/leaderboard"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--page-border)] bg-[var(--card-surface)] text-sm font-medium text-[var(--page-ink)] hover:border-[#FF6B2B] transition-colors"
          >
            Leaderboard <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/games"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--page-border)] bg-[var(--card-surface)] text-sm font-medium text-[var(--page-ink)] hover:border-[#FF6B2B] transition-colors"
          >
            <Gamepad2 className="w-4 h-4 text-[#E04F16] dark:text-[#FF6B2B]" /> Arcade
          </Link>
        </nav>

        <p className="mt-4 text-center font-mono text-xs text-[var(--page-ink-muted)]">
          <kbd className="px-2 py-0.5 rounded border border-[var(--page-border)] bg-[var(--card-surface-alt)] text-[var(--page-ink)]">Shift</kbd> +{" "}
          <kbd className="px-2 py-0.5 rounded border border-[var(--page-border)] bg-[var(--card-surface-alt)] text-[var(--page-ink)]">Enter</kbd> to retry
        </p>
      </div>
    </div>
  );
}
