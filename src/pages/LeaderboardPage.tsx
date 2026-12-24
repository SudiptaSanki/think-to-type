import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Award, Clock, Medal, Trophy, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import { ContourPattern, StarburstMark } from "@/components/TactileMotifs";

interface LeaderboardApiScore {
  wpm: number;
  accuracy: number;
  gameMode: string;
  createdAt: string;
  user?: { username?: string | null };
}

const MODE_FILTERS = [
  { id: "all", label: "Overall Best" },
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "html", label: "HTML" },
] as const;

export function LeaderboardPage() {
  usePageMeta({
    title: "Typing Leaderboard | Think to Type",
    description:
      "Compare verified WPM and accuracy standings across English, JavaScript, Python, and HTML typing modes.",
    path: "/leaderboard",
  });
  const { previewMode } = useAuth();
  const [selectedMode, setSelectedMode] = useState<string>("all");
  const [leaders, setLeaders] = useState<Array<{ rank: number; name: string; wpm: number; acc: number }>>([]);
  const [loading, setLoading] = useState<boolean>(!previewMode);
  const [notice, setNotice] = useState<string>(
    previewMode ? "Preview sandbox mode: global rankings are disabled in UI previews." : "",
  );

  useEffect(() => {
    if (previewMode) {
      setLeaders([]);
      setLoading(false);
      setNotice("Preview sandbox mode: global rankings are disabled in UI previews.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotice("");

    fetch(`/api/scores?gameMode=${encodeURIComponent(selectedMode)}&limit=50`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (response.status === 404) {
          throw new Error("preview");
        }
        if (response.status === 429) {
          throw new Error("rate_limited");
        }
        if (!response.ok) {
          throw new Error("unavailable");
        }
        return (await response.json()) as { scores?: LeaderboardApiScore[] };
      })
      .then((data) => {
        if (cancelled) return;
        const rows = Array.isArray(data.scores) ? data.scores : [];
        setLeaders(
          rows.map((row, index) => ({
            rank: index + 1,
            name: row.user?.username || "anonymous",
            wpm: row.wpm,
            acc: row.accuracy,
          })),
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const code = error instanceof Error ? error.message : "unavailable";
        setLeaders([]);
        if (code === "preview") {
          setNotice("Preview sandbox mode: global rankings are disabled in UI previews.");
        } else if (code === "rate_limited") {
          setNotice("Please wait a moment before checking rankings again.");
        } else {
          setNotice("Rankings are temporarily unavailable. Please try again shortly.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [previewMode, selectedMode]);

  return (
    <div className="flex flex-col">
      {/* Vermilion Poster Header */}
      <section className="-mt-[61px] pt-24 pb-14 px-6 md:px-12 bg-[#FF6B2B] text-[#FFFDF7] relative overflow-hidden">
        <ContourPattern stroke="#171510" opacity={0.14} className="absolute inset-0 w-full h-full" />
        <div className="relative z-10 max-w-5xl mx-auto flex items-start justify-between gap-6">
          <div>
            <h1 className="text-4xl sm:text-5xl xl:text-6xl font-bold uppercase tracking-tight leading-[0.94] mb-3">
              Verified
              <br />
              Leaderboard
            </h1>
            <p className="text-[#FFF7E6]/90 text-base max-w-2xl leading-relaxed">
              Standings use each account’s best verified speed and accuracy score across timed rounds.
            </p>
          </div>
          <StarburstMark className="w-12 h-12 text-[#F6EDD6] hidden sm:block shrink-0 mt-2" />
        </div>
      </section>

      {/* Rankings Stage */}
      <section className="bg-[var(--page-bg)] text-[var(--page-ink)] py-12 md:py-16 px-6 md:px-12 flex-1">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap gap-1.5 mb-8 rounded-2xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] p-1.5 w-fit max-w-full shadow-md">
            {MODE_FILTERS.map((mode) => {
              const active = selectedMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSelectedMode(mode.id)}
                  className={`relative px-4 py-2 rounded-xl font-mono text-xs transition-colors cursor-pointer ${
                    active ? "text-[#171510] font-bold" : "text-[#EAE0C4]/80 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="leaderboard-mode-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#FF6B2B]"
                    />
                  )}
                  <span className="relative z-10">{mode.label}</span>
                </button>
              );
            })}
          </div>

          {notice ? (
            <p role="status" className="mb-6 rounded-xl bg-[#F4D35E] px-4 py-2.5 font-mono text-xs font-semibold text-[#171510]">
              {notice}
            </p>
          ) : null}

          {/* Top 3 Animated Podium Tickets */}
          {!loading && leaders.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              {leaders.slice(0, 3).map((top, idx) => (
                <motion.div
                  key={top.rank}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -5, rotate: 0 }}
                  transition={{ delay: idx * 0.06, type: "spring", stiffness: 320, damping: 24 }}
                  className={`rounded-3xl p-5 shadow-lg border ${
                    idx === 0
                      ? "bg-[#F4D35E] text-[#171510] border-[#171510]/15 sm:rotate-[-1.5deg]"
                      : idx === 1
                        ? "bg-[var(--card-surface)] text-[var(--page-ink)] border-[var(--page-border)]"
                        : "bg-[var(--elevated-obsidian)] text-[#F6EDD6] border-[var(--elevated-obsidian-border)] sm:rotate-[1.5deg]"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs uppercase tracking-wider mb-3">
                    <span>Rank #{String(top.rank).padStart(2, "0")}</span>
                    {idx === 0 ? <Trophy className="w-4 h-4" /> : idx === 1 ? <Medal className="w-4 h-4" /> : <Award className="w-4 h-4 text-[#FF6B2B]" />}
                  </div>
                  <div className="font-mono text-sm font-bold truncate mb-2">@{top.name}</div>
                  <div className="flex items-baseline justify-between font-mono tabular-nums">
                    <span className="text-3xl font-bold">{top.wpm} WPM</span>
                    <span className="text-xs opacity-75">{top.acc}%</span>
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          <div className="rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] overflow-hidden overflow-x-auto shadow-[0_22px_50px_-20px_rgba(0,0,0,0.6)]">
            <table className="w-full text-left font-mono text-sm">
              <thead>
                <tr className="border-b border-white/10 text-[#EAE0C4]/70 text-[11px] tracking-wider uppercase bg-black/25">
                  <th className="px-6 py-4 font-medium">Rank</th>
                  <th className="px-6 py-4 font-medium">Player</th>
                  <th className="px-6 py-4 font-medium text-right">Best WPM</th>
                  <th className="px-6 py-4 font-medium text-right">Accuracy</th>
                  <th className="px-6 py-4 font-medium text-right">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[#EAE0C4]/70 text-xs">
                      <span className="inline-flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        Loading rankings...
                      </span>
                    </td>
                  </tr>
                ) : leaders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[#EAE0C4]/70 text-xs">
                      {notice || "No verified public scores yet. Claim your username and finish a timed test!"}
                    </td>
                  </tr>
                ) : (
                  leaders.map((leader) => (
                    <tr key={leader.rank} className="border-b border-white/10 last:border-b-0 hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 text-[#FF6B2B] font-bold">
                        <div className="flex items-center gap-2">
                          {leader.rank === 1 && <Trophy className="w-4 h-4 text-[#F4D35E]" />}
                          {leader.rank === 2 && <Medal className="w-4 h-4 text-[#F6EDD6]" />}
                          {leader.rank === 3 && <Award className="w-4 h-4 text-[#FF6B2B]" />}
                          {leader.rank > 3 && <span className="w-4" />}
                          {String(leader.rank).padStart(2, "0")}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-[#FFFDF7]">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center bg-white/5">
                            <User className="w-3.5 h-3.5 text-[#FF6B2B]" />
                          </div>
                          @{leader.name}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right text-[#F4D35E] font-bold tabular-nums">{leader.wpm}</td>
                      <td className="px-6 py-4 text-right text-[#EAE0C4]/80 tabular-nums">{leader.acc}%</td>
                      <td className="px-6 py-4 text-right text-[#9196A1]">--</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
