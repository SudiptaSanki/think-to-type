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
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { sound } from "@/lib/sound";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import {
  loadLocalHistory,
  persistLifetimeXp,
  recordLocalRun,
  type LocalRunRecord,
} from "@/lib/typing/client-metrics";
import { ContourPattern, StarburstMark } from "@/components/TactileMotifs";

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
  const [recentHistory, setRecentHistory] = useState<LocalRunRecord[]>([]);
  const [scoreStatus, setScoreStatus] = useState<
    "pending" | "saved" | "error" | "unauthorized" | "guest"
  >("pending");
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const ratioBarRef = useRef<HTMLDivElement>(null);
  const xpBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("typingResults");
    if (!saved) {
      setLoaded(true);
      setRecentHistory(loadLocalHistory());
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
      setRecentHistory(recorded.history);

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
    if (w >= 120) return { title: "RAPID", tier: "S+", color: "text-[#FF6B2B] border-[#FF6B2B]/40 bg-[#FF6B2B]/10" };
    if (w >= 90) return { title: "SHARP", tier: "S", color: "text-sky-300 border-sky-400/40 bg-sky-500/10" };
    if (w >= 70) return { title: "STEADY", tier: "A", color: "text-blue-300 border-blue-400/40 bg-blue-500/10" };
    if (w >= 50) return { title: "FLUID", tier: "B", color: "text-amber-300 border-amber-400/40 bg-amber-500/10" };
    if (w >= 30) return { title: "BUILDER", tier: "C", color: "text-zinc-300 border-zinc-400/40 bg-zinc-500/10" };
    return { title: "WARMUP", tier: "D", color: "text-zinc-400 border-zinc-600 bg-zinc-900" };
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

  // Apply dynamic widths and tooltip coordinates via CSSOM (keeps static style attributes out of JSX).
  useEffect(() => {
    if (ratioBarRef.current && results) {
      ratioBarRef.current.style.width = `${Math.max(0, Math.min(100, results.accuracy))}%`;
    }
    if (xpBarRef.current) {
      xpBarRef.current.style.width = `${Math.min(100, Math.round((xpInfo.xpProgress / xpInfo.xpRequired) * 100))}%`;
    }
  }, [results, xpInfo]);

  useEffect(() => {
    if (tooltipRef.current && hoveredIndex !== null && chartData.points[hoveredIndex]) {
      const pt = chartData.points[hoveredIndex];
      tooltipRef.current.style.left = `${(pt.x / chartData.width) * 100}%`;
      tooltipRef.current.style.top = `${(pt.y / chartData.height) * 100}%`;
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
    const shareText = `Think to Type Score\nSpeed: ${results.wpm} WPM (Raw: ${results.rawSpeed})\nAccuracy: ${results.accuracy}%\nRank: ${tierInfo.title} (${tierInfo.tier})\nhttps://thinktotype.pages.dev/practice`;
    void navigator.clipboard.writeText(shareText);
    setCopied(true);
    sound.playSuccess(750);
    setTimeout(() => setCopied(false), 2500);
  };

  if (loaded && !results) {
    return (
      <div className="bg-[var(--page-bg)] text-[var(--page-ink)] py-20 px-6 min-h-full">
        <div className="max-w-xl mx-auto rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-10 text-center shadow-xl">
          <StarburstMark className="w-8 h-8 text-[#FF6B2B] mx-auto mb-4" />
          <h1 className="text-3xl font-bold uppercase tracking-tight mb-3">No Test Results Yet</h1>
          <p className="text-sm text-[#EAE0C4]/80 mb-8">
            Complete a typing test to see your net WPM, raw speed, character breakdown, velocity chart, and personal history.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/practice"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FF6B2B] text-[#171510] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#FF844D] transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Start Typing Test
            </Link>
            <Link
              to="/learn"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-white/20 text-[#F6EDD6] font-mono text-xs uppercase tracking-wider hover:border-[#FF6B2B] transition-colors"
            >
              Browse Lessons
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!results) return null;

  return (
    <div className="bg-[var(--page-bg)] text-[var(--page-ink)] py-12 md:py-16 px-6 md:px-12 min-h-full">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-2.5">
            <StarburstMark className="w-5 h-5 text-[#FF6B2B]" />
            <span className="font-mono text-xs font-bold tracking-widest text-[#FF6B2B] uppercase">
              Speed Test Completed
            </span>
            {isPersonalBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F4D35E] text-[#171510] px-2.5 py-0.5 font-mono text-[11px] font-bold">
                <Trophy className="w-3 h-3" /> Personal Best
              </span>
            )}
          </div>
          <div className="font-mono text-xs text-[var(--page-ink-muted)]">
            <kbd className="px-2 py-0.5 rounded-md bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6]">Shift</kbd> +{" "}
            <kbd className="px-2 py-0.5 rounded-md bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6]">Enter</kbd> to retry
          </div>
        </div>

        <div className="rounded-[28px] bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-7 md:p-10 mb-8 relative overflow-hidden shadow-[0_26px_60px_-24px_rgba(0,0,0,0.75)]">
          <ContourPattern stroke="#F6EDD6" opacity={0.07} className="absolute inset-0 w-full h-full" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <span className={`rounded-lg font-mono text-xs font-bold uppercase tracking-widest px-3 py-1 border ${tierInfo.color}`}>
                  Rank {tierInfo.tier} · {tierInfo.title}
                </span>
                <span className="font-mono text-xs text-[#EAE0C4]/70 uppercase tracking-widest">
                  {results.testMode ?? "time"} · {results.contentMode ?? results.difficulty ?? "standard"}
                </span>
                {streakCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-[#F4D35E]">
                    <Flame className="w-3.5 h-3.5" /> {streakCount}-day streak
                  </span>
                )}
              </div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight uppercase text-[#FFFDF7]">
                Session Summary
              </h1>
            </div>

            <div className="flex flex-col items-start md:items-end gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleShare}
                  className="rounded-full flex items-center gap-2 px-5 py-2.5 border border-white/20 bg-white/5 font-mono text-xs uppercase tracking-widest text-[#F6EDD6] hover:border-[#FF6B2B] transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#D8FF3E]" /> : <Share2 className="w-3.5 h-3.5 text-[#EAE0C4]" />}
                  {copied ? "Copied Score" : "Share Score"}
                </button>
                <Link
                  to="/practice"
                  className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#FF6B2B] text-[#171510] font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#FF844D] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Try Again
                </Link>
              </div>
              {scoreStatus === "saved" && (
                <span className="font-mono text-[11px] text-[#D8FF3E] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved to leaderboard
                  {newBadges.length > 0 ? ` · Unlocked: ${newBadges.join(", ")}` : ""}
                </span>
              )}
              {scoreStatus === "unauthorized" && (
                <span className="font-mono text-[11px] text-amber-400">
                  Log in and claim a username to save scores.
                </span>
              )}
              {scoreStatus === "guest" && (
                <span className="font-mono text-[11px] text-[#EAE0C4]/70">
                  Saved locally in your browser history.
                </span>
              )}
              {scoreStatus === "error" && (
                <span role="alert" className="font-mono text-[11px] text-red-400">
                  Score could not be saved. Reload to retry safely.
                </span>
              )}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 py-8 border-b border-white/10">
            <motion.div whileHover={{ rotate: 0, y: -4 }} className="rounded-2xl bg-[#FF6B2B] text-[#171510] p-4 sm:p-5 rotate-[-1.5deg] shadow-lg flex flex-col justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-2">
                <Gauge className="w-3.5 h-3.5" /> Net Speed
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-4xl sm:text-5xl font-extrabold text-[#FFFDF7] tracking-tight tabular-nums">{results.wpm}</span>
                <span className="font-mono text-xs font-bold uppercase">WPM</span>
              </div>
              <span className="font-mono text-[10px] text-[#171510]/80 mt-2">5 chars per word</span>
            </motion.div>

            <motion.div whileHover={{ rotate: 0, y: -4 }} className="rounded-2xl bg-[#FFFDF7] text-[#171510] p-4 sm:p-5 shadow-lg flex flex-col justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-2">
                <Activity className="w-3.5 h-3.5 text-[#FF6B2B]" /> Accuracy
              </span>
              <div className="flex items-baseline gap-1">
                <span className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums">{results.accuracy}</span>
                <span className="font-mono text-xs font-bold uppercase">%</span>
              </div>
              <span className="font-mono text-[10px] text-[#171510]/70 mt-2">
                {results.trueAccuracy !== undefined && results.trueAccuracy !== results.accuracy
                  ? `Keystroke: ${results.trueAccuracy}%`
                  : `${results.correctChars} ok · ${results.incorrectChars} err`}
              </span>
            </motion.div>

            <motion.div whileHover={{ rotate: 0, y: -4 }} className="rounded-2xl bg-[#F4D35E] text-[#171510] p-4 sm:p-5 rotate-[1.5deg] shadow-lg flex flex-col justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-2">
                <Zap className="w-3.5 h-3.5" /> Consistency
              </span>
              <span className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums">
                {results.consistency}%
              </span>
              <span className="font-mono text-[10px] text-[#171510]/75 mt-2">Cadence stability</span>
            </motion.div>

            <div className="rounded-2xl border border-white/15 bg-black/30 p-4 sm:p-5 flex flex-col justify-between">
              <span className="font-mono text-[10px] uppercase text-[#EAE0C4]/70 tracking-widest flex items-center gap-1.5 mb-2">
                <Clock className="w-3.5 h-3.5 text-[#FF6B2B]" /> Raw Speed
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono text-4xl sm:text-5xl font-extrabold text-[#F6EDD6] tracking-tight tabular-nums">{results.rawSpeed}</span>
                <span className="font-mono text-xs text-[#EAE0C4]/70 uppercase">WPM</span>
              </div>
              <span className="font-mono text-[10px] text-[#9196A1] mt-2">Gross speed</span>
            </div>
          </div>

          <div className="relative z-10 pt-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-mono text-xs uppercase tracking-widest text-[#F6EDD6] font-bold">
                Velocity Trajectory (WPM over Time)
              </h2>
              <span className="font-mono text-[11px] text-[#F4D35E]">
                Peak: {Math.max(...(results.wpmHistory || [results.wpm]))} WPM
              </span>
            </div>

            <div className="relative w-full h-[220px] rounded-xl bg-background border border-border overflow-visible mt-2">
              {hoveredIndex !== null && chartData.points[hoveredIndex] && (
                <div
                  ref={tooltipRef}
                  className="absolute z-10 bg-surface border border-border/50 rounded-sm shadow-xl px-4 py-3 pointer-events-none transform -translate-x-1/2 -translate-y-[120%]"
                >
                  <div className="flex gap-6 font-mono text-[11px] mb-1">
                    <div className="flex flex-col">
                      <span className="text-muted tracking-widest uppercase mb-0.5">WPM</span>
                      <span className="text-primary font-bold text-lg">{chartData.points[hoveredIndex].val}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-muted tracking-widest uppercase mb-0.5">Raw</span>
                      <span className="text-zinc-300 font-bold text-lg">{chartData.points[hoveredIndex].rawVal}</span>
                    </div>
                  </div>
                  <div className="flex gap-6 font-mono text-[11px]">
                    <div className="flex flex-col">
                      <span className="text-muted tracking-widest uppercase mb-0.5">Errors</span>
                      <span className="text-red-500 font-bold text-lg">{chartData.points[hoveredIndex].errVal}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-muted tracking-widest uppercase mb-0.5">Burst</span>
                      <span className="text-info font-bold text-lg">{chartData.points[hoveredIndex].burstVal}</span>
                    </div>
                  </div>
                  <div className="mt-2 pt-2 border-t border-border/50 text-[9px] text-muted text-center tracking-widest uppercase">
                    Time: {chartData.points[hoveredIndex].sec}s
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
                    <stop offset="0%" stopColor="var(--sig)" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="var(--sig)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <line x1={chartData.paddingX} y1={chartData.paddingY} x2={chartData.width - chartData.paddingX} y2={chartData.paddingY} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
                <line x1={chartData.paddingX} y1={chartData.height / 2} x2={chartData.width - chartData.paddingX} y2={chartData.height / 2} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
                <line x1={chartData.paddingX} y1={chartData.height - chartData.paddingY} x2={chartData.width - chartData.paddingX} y2={chartData.height - chartData.paddingY} stroke="rgba(255,255,255,0.05)" strokeDasharray="4 4" />
                {hoveredIndex !== null && chartData.points[hoveredIndex] && (
                  <line x1={chartData.points[hoveredIndex].x} y1={chartData.paddingY} x2={chartData.points[hoveredIndex].x} y2={chartData.height - chartData.paddingY} stroke="rgba(255,255,255,0.15)" strokeWidth="2" />
                )}
                <text x={chartData.paddingX - 10} y={chartData.paddingY + 4} textAnchor="end" className="fill-muted font-mono text-[9px]">{chartData.maxWpm}</text>
                <text x={chartData.paddingX - 10} y={chartData.height / 2 + 4} textAnchor="end" className="fill-muted font-mono text-[9px]">{Math.round(chartData.maxWpm / 2)}</text>
                <text x={chartData.paddingX - 10} y={chartData.height - chartData.paddingY + 4} textAnchor="end" className="fill-muted font-mono text-[9px]">0</text>
                {chartData.areaD && <path d={chartData.areaD} fill="url(#velocityGradient)" />}
                {chartData.rawPathD && <path d={chartData.rawPathD} fill="none" stroke="#52525B" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />}
                {chartData.wpmPathD && (
                  <motion.path d={chartData.wpmPathD} fill="none" stroke="var(--sig)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: "easeOut" }} />
                )}
                {chartData.points.map((pt, i) =>
                  pt.errVal > 0 ? <circle key={`err-${i}`} cx={pt.x} cy={pt.errY} r="2.5" className="fill-red-500" /> : null,
                )}
                {chartData.points.map((pt, i) => (
                  <circle key={`pts-${i}`} cx={pt.x} cy={pt.y} r={hoveredIndex === i ? "4" : "2"} className={hoveredIndex === i ? "fill-primary" : "fill-primary opacity-50"} />
                ))}
              </svg>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="rounded-3xl md:col-span-1 p-6 bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] flex flex-col justify-between shadow-lg">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-mono text-[10px] uppercase text-[#EAE0C4]/75 tracking-widest flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF6B2B]" /> Session XP
                </h2>
                <span className="font-mono text-xs text-[#F4D35E] font-bold">+{xpInfo.xpEarned} XP</span>
              </div>
              <div className="mb-6">
                <span className="block font-mono text-xs text-[#EAE0C4]/65 uppercase">Current Level</span>
                <p className="text-2xl font-bold uppercase tracking-tight text-[#FFFDF7]">
                  LVL {xpInfo.currentLevel} · {xpInfo.levelTitle}
                </p>
              </div>
              <div className="mb-2">
                <div className="flex justify-between font-mono text-[11px] text-[#EAE0C4]/75 mb-1.5">
                  <span>Next Tier</span>
                  <span>{xpInfo.xpProgress} / {xpInfo.xpRequired} XP</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-black/40 border border-white/10 overflow-hidden">
                  <div ref={xpBarRef} className="h-full bg-[#FF6B2B] rounded-full transition-all duration-500" />
                </div>
              </div>
            </div>
            <p className="pt-5 border-t border-white/10 font-mono text-[11px] text-[#EAE0C4]/70">
              {recentHistory.length} {recentHistory.length === 1 ? "run" : "runs"} stored locally in your browser.
            </p>
          </div>

          <div className="rounded-3xl md:col-span-2 p-6 bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] shadow-lg">
            <h2 className="font-mono text-xs uppercase tracking-widest text-[#FFFDF7] font-bold mb-6 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#FF6B2B]" /> Character Breakdown
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="rounded-2xl p-3.5 border border-white/10 bg-black/30">
                <span className="block font-mono text-[10px] uppercase text-[#EAE0C4]/65">Correct</span>
                <span className="font-mono text-xl font-bold text-[#D8FF3E]">{results.correctChars}</span>
              </div>
              <div className="rounded-2xl p-3.5 border border-white/10 bg-black/30">
                <span className="block font-mono text-[10px] uppercase text-[#EAE0C4]/65">Incorrect</span>
                <span className="font-mono text-xl font-bold text-[#F87171]">{results.incorrectChars}</span>
              </div>
              <div className="rounded-2xl p-3.5 border border-white/10 bg-black/30">
                <span className="block font-mono text-[10px] uppercase text-[#EAE0C4]/65">Extra</span>
                <span className="font-mono text-xl font-bold text-[#F4D35E]">{results.extraChars ?? 0}</span>
              </div>
              <div className="rounded-2xl p-3.5 border border-white/10 bg-black/30">
                <span className="block font-mono text-[10px] uppercase text-[#EAE0C4]/65">Missed</span>
                <span className="font-mono text-xl font-bold text-[#EAE0C4]">{results.missedChars ?? 0}</span>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-white/10">
              <div className="flex justify-between font-mono text-[11px] text-[#EAE0C4]/75 mb-2">
                <span>Duration: {results.timeTaken}s · {results.wordsTyped} words</span>
                <span>{results.correctChars} Correct / {results.incorrectChars} Incorrect</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-red-500/30 overflow-hidden flex">
                <div ref={ratioBarRef} className="h-full bg-[#FF6B2B] transition-all duration-500" />
              </div>
            </div>
          </div>
        </div>

        {missedEntries.length > 0 && (
          <div className="rounded-3xl p-6 mb-8 bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <h2 className="font-mono text-xs uppercase tracking-widest text-[#FFFDF7] font-bold flex items-center gap-2">
                <Target className="w-4 h-4 text-[#FF6B2B]" /> Most Missed Keys
              </h2>
              {drillChars && (
                <Link
                  to={`/practice?drill=${encodeURIComponent(drillChars)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F4D35E] text-[#171510] font-mono text-xs font-bold hover:bg-[#ffe17c] transition-colors"
                >
                  Drill Missed Keys <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              {missedEntries.map(([ch, count]) => (
                <div
                  key={ch}
                  className="min-w-[64px] rounded-2xl border border-[#F87171]/40 bg-[#F87171]/15 px-3 py-2.5 text-center font-mono"
                >
                  <span className="block text-lg font-bold text-[#FFFDF7]">
                    {ch === " " ? "SPC" : ch}
                  </span>
                  <span className="block text-[10px] text-[#F87171]">
                    {count} {count === 1 ? "miss" : "misses"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-3xl p-6 bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
          <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto">
            <Link
              to="/practice"
              className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#FF6B2B] text-[#171510] font-mono text-xs uppercase tracking-wider font-bold hover:bg-[#FF844D] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Repeat Test
            </Link>
            <Link
              to="/games"
              className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-full border border-white/20 bg-white/5 font-mono text-xs uppercase tracking-widest text-[#F6EDD6] hover:border-[#FF6B2B] transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#FF6B2B]" /> Arcade Mini-Games
            </Link>
          </div>
          <Link
            to="/leaderboard"
            className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#F4D35E] hover:text-[#FF6B2B] transition-colors"
          >
            View Leaderboard <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
