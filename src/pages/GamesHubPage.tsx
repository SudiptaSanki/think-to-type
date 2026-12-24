import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowRight,
  Binary,
  Brain,
  Gamepad2,
  Gauge,
  Play,
  Rocket,
  Search,
  Swords,
} from "lucide-react";
import { ARCADE_GAMES, type ArcadeGameInfo } from "@/modules/arcade/registry";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import { ContourPattern, StarburstMark } from "@/components/TactileMotifs";

function GameIcon({
  name,
  className = "w-6 h-6",
}: {
  name: ArcadeGameInfo["iconName"];
  className?: string;
}) {
  switch (name) {
    case "Swords":
      return <Swords className={className} />;
    case "Gauge":
      return <Gauge className={className} />;
    case "Rocket":
      return <Rocket className={className} />;
    case "Brain":
      return <Brain className={className} />;
    case "Binary":
      return <Binary className={className} />;
    default:
      return <Gamepad2 className={className} />;
  }
}

interface CardThemeSpec {
  surfaceClass: string;
  borderClass: string;
  badgeClass: string;
  subInkClass: string;
  ctaClass: string;
  previewBgClass: string;
}

const CARD_THEMES: Record<string, CardThemeSpec> = {
  "typing-ninja": {
    surfaceClass: "bg-[#171510] text-[#F6EDD6]",
    borderClass: "border-[#FF6B2B]/80",
    badgeClass: "bg-[#FF6B2B]/15 text-[#FF6B2B] border-[#FF6B2B]/40",
    subInkClass: "text-[#EAE0C4]/75",
    ctaClass: "bg-[#FF6B2B] text-[#171510] hover:bg-[#FF7F47]",
    previewBgClass: "bg-black/45 border-white/10",
  },
  "word-race": {
    surfaceClass: "bg-[#2563EB] text-[#FFFDF7]",
    borderClass: "border-[#F4D35E]",
    badgeClass: "bg-[#171510]/30 text-[#F4D35E] border-[#F4D35E]/50",
    subInkClass: "text-[#EFF6FF]/85",
    ctaClass: "bg-[#F4D35E] text-[#171510] hover:bg-[#F9DF7E]",
    previewBgClass: "bg-[#171510]/35 border-white/20",
  },
  "asteroid-defense": {
    surfaceClass: "bg-[#F6EDD6] text-[#171510]",
    borderClass: "border-[#2563EB]",
    badgeClass: "bg-[#2563EB]/12 text-[#1D4ED8] border-[#2563EB]/30",
    subInkClass: "text-[#171510]/75",
    ctaClass: "bg-[#2563EB] text-[#FFFDF7] hover:bg-[#1D4ED8]",
    previewBgClass: "bg-[#171510]/8 border-[#171510]/15",
  },
  "word-puzzle": {
    surfaceClass: "bg-[#F4D35E] text-[#171510]",
    borderClass: "border-[#171510]",
    badgeClass: "bg-[#171510]/10 text-[#171510] border-[#171510]/25",
    subInkClass: "text-[#171510]/80",
    ctaClass: "bg-[#171510] text-[#F4D35E] hover:bg-[#2A261E]",
    previewBgClass: "bg-[#171510]/10 border-[#171510]/15",
  },
  "number-game": {
    surfaceClass: "bg-[#0F172A] text-[#F6EDD6]",
    borderClass: "border-[#60A5FA]",
    badgeClass: "bg-[#3B82F6]/20 text-[#93C5FD] border-[#60A5FA]/40",
    subInkClass: "text-[#CBD5E1]/80",
    ctaClass: "bg-[#60A5FA] text-[#0F172A] hover:bg-[#93C5FD]",
    previewBgClass: "bg-black/45 border-[#60A5FA]/25",
  },
};

/** Compact tactical graphic preview embedded inside each fanned arcade card. */
function CardMiniVisual({
  game,
  theme,
}: {
  game: ArcadeGameInfo;
  theme: CardThemeSpec;
}) {
  if (game.slug === "typing-ninja") {
    return (
      <div className={`rounded-2xl border p-3 ${theme.previewBgClass} flex items-center justify-between gap-2`}>
        <div className="flex flex-wrap gap-1.5">
          {["katana", "reflex", "combo"].map((word) => (
            <span
              key={word}
              className="rounded-md border border-[#FF6B2B]/40 bg-[#FF6B2B]/15 px-2 py-0.5 font-mono text-[10px] text-[#FF6B2B]"
            >
              {word}
            </span>
          ))}
        </div>
        <span className="font-mono text-[10px] uppercase text-[#EAE0C4]/70 shrink-0">3 Lives</span>
      </div>
    );
  }

  if (game.slug === "word-race") {
    return (
      <div className={`rounded-2xl border p-3 ${theme.previewBgClass} space-y-1.5`}>
        {[
          { label: "YOU", width: "86%", bar: "bg-[#F4D35E]" },
          { label: "NOVA", width: "70%", bar: "bg-white/75" },
          { label: "APEX", width: "58%", bar: "bg-white/40" },
        ].map((lane) => (
          <div key={lane.label} className="flex items-center gap-2 font-mono text-[9px]">
            <span className="w-9 opacity-80">{lane.label}</span>
            <div className="flex-1 h-1.5 rounded-full bg-black/25 overflow-hidden">
              <div className={`h-full rounded-full ${lane.bar}`} style={{ width: lane.width }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (game.slug === "asteroid-defense") {
    return (
      <div className={`rounded-2xl border p-3 ${theme.previewBgClass} flex items-center justify-between`}>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#1D4ED8]">
            Orbital Lock
          </div>
          <div className="font-mono text-xs font-semibold mt-0.5">[meteor-9] · 100%</div>
        </div>
        <div className="w-9 h-9 rounded-full border-2 border-dashed border-[#2563EB] flex items-center justify-center text-[#2563EB]">
          <Rocket className="w-4 h-4" />
        </div>
      </div>
    );
  }

  if (game.slug === "word-puzzle") {
    return (
      <div className={`rounded-2xl border p-3 ${theme.previewBgClass} flex items-center justify-center gap-1.5`}>
        {["C", "I", "P", "H", "E", "R"].map((ch, idx) => (
          <span
            key={`${ch}-${idx}`}
            className="w-7 h-8 rounded-lg bg-[#171510] text-[#F4D35E] font-mono text-xs font-bold flex items-center justify-center"
          >
            {ch}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border p-3 ${theme.previewBgClass} grid grid-cols-4 gap-1.5 font-mono text-[11px] font-bold text-center`}>
      {["1024", "4096", "8080", "1337"].map((num) => (
        <span key={num} className="rounded-lg bg-[#3B82F6]/20 border border-[#60A5FA]/30 py-1 text-[#93C5FD]">
          {num}
        </span>
      ))}
    </div>
  );
}

interface FannedArcadeCardProps {
  game: ArcadeGameInfo;
  index: number;
  total: number;
  smoothIndex: MotionValue<number>;
  isFocused: boolean;
  spreadX: number;
  onFocusCard: (index: number) => void;
  onLaunchGame: (slug: string) => void;
}

/**
 * Individual card inside the scroll-to-spin fanned deck.
 * Computes arc translation, tilt, scale, depth, and opacity directly on
 * Framer Motion values so scrolling runs smoothly without React re-renders.
 */
function FannedArcadeCard({
  game,
  index,
  total,
  smoothIndex,
  isFocused,
  spreadX,
  onFocusCard,
  onLaunchGame,
}: FannedArcadeCardProps) {
  const theme = CARD_THEMES[game.slug] ?? CARD_THEMES["typing-ninja"];
  const delta = useTransform(smoothIndex, (current) => index - current);

  const x = useTransform(delta, (d) => d * spreadX);
  const y = useTransform(delta, (d) => Math.pow(Math.abs(d), 1.45) * 26);
  const rotate = useTransform(delta, (d) => d * 7.2);
  const scale = useTransform(delta, (d) => Math.max(0.75, 1 - Math.abs(d) * 0.085));
  const opacity = useTransform(delta, (d) => {
    const abs = Math.abs(d);
    if (abs > 2.75) return 0;
    return Math.max(0.38, 1 - abs * 0.22);
  });
  const zIndex = useTransform(delta, (d) => 40 - Math.round(Math.abs(d) * 10));

  return (
    <motion.article
      style={{ x, y, rotate, scale, opacity, zIndex }}
      whileHover={{ y: isFocused ? -10 : -4 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      onClick={() => (isFocused ? onLaunchGame(game.slug) : onFocusCard(index))}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (isFocused) onLaunchGame(game.slug);
          else onFocusCard(index);
        }
      }}
      aria-label={`${game.title} — ${isFocused ? "Press Enter to launch" : "Focus card"}`}
      className={`absolute w-[280px] sm:w-[325px] md:w-[355px] h-[345px] sm:h-[380px] rounded-[28px] border-2 p-6 flex flex-col justify-between cursor-pointer select-none shadow-[0_32px_64px_-16px_rgba(0,0,0,0.68)] ${
        theme.surfaceClass
      } ${theme.borderClass} ${isFocused ? "ring-4 ring-white/15" : ""}`}
    >
      {/* Top index + category badge */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-bold tracking-[0.2em] opacity-80">
          {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${theme.badgeClass}`}
        >
          <GameIcon name={game.iconName} className="w-3 h-3" />
          {game.category}
        </span>
      </div>

      {/* Main bold typography & description */}
      <div className="my-auto py-2">
        <div className={`font-mono text-[10px] uppercase tracking-[0.2em] mb-1.5 ${theme.subInkClass}`}>
          {game.difficulty} Pace
        </div>
        <h2 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-[0.94] mb-3">
          {game.title}
        </h2>
        <p className={`text-xs sm:text-sm leading-relaxed line-clamp-2 ${theme.subInkClass}`}>
          {game.desc}
        </p>
      </div>

      {/* Kinetic preview + direct card CTA */}
      <div className="space-y-3">
        <CardMiniVisual game={game} theme={theme} />

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className={`font-mono text-[10px] uppercase tracking-wider truncate ${theme.subInkClass}`}>
            {game.skills.split("•")[0].trim()}
          </span>
          <Link
            to={`/games/${game.slug}`}
            onClick={(e) => e.stopPropagation()}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors shrink-0 ${theme.ctaClass}`}
          >
            <span>Play</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

export function GamesHubPage() {
  usePageMeta({
    title: "Typing Arcade Mini-Games | Think to Type",
    description:
      "Play five free typing games designed to build reflex speed, pacing, accuracy, vocabulary, and number-row fluency.",
    path: "/games",
  });
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"ALL" | "EASY" | "MEDIUM" | "HARD">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [activeIndex, setActiveIndex] = useState(0);
  const [spreadX, setSpreadX] = useState(235);

  const deckSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const updateSpread = () => {
      const w = window.innerWidth;
      if (w < 640) setSpreadX(160);
      else if (w < 1024) setSpreadX(205);
      else setSpreadX(245);
    };
    updateSpread();
    window.addEventListener("resize", updateSpread);
    return () => window.removeEventListener("resize", updateSpread);
  }, []);

  const filteredGames = useMemo(
    () =>
      ARCADE_GAMES.filter((g) => {
        if (activeTab !== "ALL" && g.difficulty.toUpperCase() !== activeTab) return false;
        if (selectedCategory !== "ALL" && g.category.toUpperCase() !== selectedCategory) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            g.title.toLowerCase().includes(q) ||
            g.desc.toLowerCase().includes(q) ||
            g.skills.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [activeTab, searchQuery, selectedCategory],
  );

  const maxIndex = Math.max(0, filteredGames.length - 1);
  const clampedActiveIndex = Math.min(activeIndex, maxIndex);
  const activeGame = filteredGames[clampedActiveIndex] ?? ARCADE_GAMES[0];

  const { scrollYProgress } = useScroll({
    target: deckSectionRef,
    offset: ["start start", "end end"],
  });

  const rawIndex = useTransform(scrollYProgress, (p) => (maxIndex === 0 ? 0 : p * maxIndex));
  const smoothIndex = useSpring(rawIndex, { stiffness: 210, damping: 28, mass: 0.45 });
  const progressBarScaleX = useTransform(smoothIndex, (idx) =>
    maxIndex === 0 ? 1 : Math.min(1, Math.max(0.12, (idx + 1) / filteredGames.length)),
  );

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (maxIndex === 0) {
      if (activeIndex !== 0) setActiveIndex(0);
      return;
    }
    const nextIdx = Math.min(maxIndex, Math.max(0, Math.round(latest * maxIndex)));
    if (nextIdx !== activeIndex) {
      setActiveIndex(nextIdx);
    }
  });

  const scrollToCardIndex = useCallback(
    (targetIdx: number) => {
      const clamped = Math.min(maxIndex, Math.max(0, targetIdx));
      setActiveIndex(clamped);
      const section = deckSectionRef.current;
      if (!section || maxIndex === 0) return;

      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const scrollableDistance = Math.max(0, section.offsetHeight - window.innerHeight);
      const targetY = sectionTop + (clamped / maxIndex) * scrollableDistance;
      window.scrollTo({ top: targetY, behavior: "smooth" });
    },
    [maxIndex],
  );

  // Reset to first filtered game when filter count changes
  useEffect(() => {
    setActiveIndex(0);
  }, [activeTab, selectedCategory, searchQuery]);

  // Support left/right keyboard navigation on the games stage
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight") {
        scrollToCardIndex(clampedActiveIndex + 1);
      } else if (e.key === "ArrowLeft") {
        scrollToCardIndex(clampedActiveIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [clampedActiveIndex, scrollToCardIndex]);

  const deckTrackHeightStyle =
    filteredGames.length > 1 ? { height: `${Math.max(220, filteredGames.length * 52)}vh` } : undefined;

  return (
    <div className="flex flex-col">
      {/* Scroll-to-Spin Sticky Fanned Deck Showcase (Cobalt / Obsidian Grid Stage) */}
      <section
        ref={deckSectionRef}
        style={deckTrackHeightStyle}
        className={`-mt-[61px] relative bg-[#11131A] text-[#F6EDD6] ${
          filteredGames.length <= 1 ? "min-h-[calc(100dvh)]" : ""
        }`}
      >
        <motion.div
          onPanEnd={(_event, info) => {
            if (filteredGames.length <= 1) return;
            if (info.offset.x < -55) scrollToCardIndex(clampedActiveIndex + 1);
            else if (info.offset.x > 55) scrollToCardIndex(clampedActiveIndex - 1);
          }}
          className="sticky top-0 h-dvh pt-[72px] pb-4 px-4 sm:px-8 md:px-12 flex flex-col justify-between overflow-hidden"
          style={{
            backgroundImage: `
              radial-gradient(circle at 50% 42%, rgba(37, 99, 235, 0.24), transparent 62%),
              linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px)
            `,
            backgroundSize: "100% 100%, 44px 44px, 44px 44px",
          }}
        >
          <ContourPattern stroke="#60A5FA" opacity={0.08} className="absolute inset-0 w-full h-full" />

          {/* Top Compact Poster Headline + Interactive Filters */}
          <div className="relative z-20 max-w-7xl w-full mx-auto flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#2563EB]/25 border border-[#60A5FA]/35 px-3 py-1 mb-2">
                <StarburstMark className="w-3.5 h-3.5 text-[#F4D35E]" spin={false} />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#93C5FD] font-bold">
                  Typing Arcade // {ARCADE_GAMES.length} Modes
                </span>
              </div>
              <h1 className="text-3xl sm:text-5xl xl:text-[54px] font-bold uppercase tracking-tight leading-[0.88] text-[#FFFDF7]">
                Five Ways To{" "}
                <span className="text-[#60A5FA]">Test Reflexes</span>
              </h1>
            </div>

            {/* Compact Filter Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-full bg-white/5 border border-white/10 p-1">
                {(["ALL", "EASY", "MEDIUM", "HARD"] as const).map((tab) => {
                  const active = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`relative px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                        active ? "text-[#171510] font-bold" : "text-[#EAE0C4]/75 hover:text-white"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="arcade-difficulty-pill"
                          transition={{ type: "spring", stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#F4D35E]"
                        />
                      )}
                      <span className="relative z-10">{tab === "ALL" ? "All" : tab}</span>
                    </button>
                  );
                })}
              </div>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter games by category"
                className="rounded-full px-3.5 py-2 bg-[#171B26] border border-white/15 text-[#F6EDD6] font-mono text-[10px] uppercase tracking-wider focus:outline-none focus:border-[#60A5FA] cursor-pointer"
              >
                <option value="ALL">All Categories</option>
                <option value="REFLEX">Reflex</option>
                <option value="SPEED">Speed</option>
                <option value="ACTION">Action</option>
                <option value="PUZZLE">Puzzle</option>
                <option value="NUMBERS">Numbers</option>
              </select>

              <div className="relative w-36 sm:w-44">
                <Search className="w-3.5 h-3.5 text-[#EAE0C4]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search mode..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#171B26] border border-white/15 text-[#F6EDD6] font-mono text-[11px] placeholder:text-[#EAE0C4]/40 focus:outline-none focus:border-[#60A5FA]"
                />
              </div>
            </div>
          </div>

          {/* Centerpiece: Fanned 3D Perspective Card Stack */}
          <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center my-2">
            {filteredGames.length === 0 ? (
              <div className="rounded-3xl bg-[#171510]/90 border border-white/15 px-8 py-12 text-center max-w-md">
                <p className="font-mono text-xs uppercase tracking-widest text-[#EAE0C4]/80 mb-4">
                  No arcade games match your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("ALL");
                    setSelectedCategory("ALL");
                    setSearchQuery("");
                  }}
                  className="rounded-full px-6 py-2.5 bg-[#2563EB] text-[#FFFDF7] font-mono text-xs uppercase tracking-widest font-bold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div
                aria-label="Scroll-to-spin fanned arcade cards"
                className="relative w-full max-w-6xl h-full flex items-center justify-center"
              >
                {filteredGames.map((game, idx) => (
                  <FannedArcadeCard
                    key={game.slug}
                    game={game}
                    index={idx}
                    total={filteredGames.length}
                    smoothIndex={smoothIndex}
                    isFocused={idx === clampedActiveIndex}
                    spreadX={spreadX}
                    onFocusCard={scrollToCardIndex}
                    onLaunchGame={(slug) => navigate(`/games/${slug}`)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Bottom Sticky HUD Controls (Progress Pill + Active CTA Pill + Tip) */}
          <div className="relative z-20 max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Bottom-Left Scroll-to-Spin Progress Counter */}
            <div className="rounded-full bg-[#0A0C10]/90 border border-white/15 px-4 py-2 flex items-center gap-3">
              <span className="font-mono text-[11px] uppercase tracking-widest text-[#EAE0C4]/85">
                {String(filteredGames.length === 0 ? 0 : clampedActiveIndex + 1).padStart(2, "0")} /{" "}
                {String(filteredGames.length).padStart(2, "0")} ·{" "}
                <span className="text-[#60A5FA]">
                  {filteredGames.length > 1 ? "Scroll To Spin" : "Focused"}
                </span>
              </span>
              <div className="w-20 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <motion.div
                  style={{ scaleX: progressBarScaleX, transformOrigin: "left" }}
                  className="h-full rounded-full bg-[#60A5FA]"
                />
              </div>
            </div>

            {/* Bottom-Center Prominent Active Game Pill CTA */}
            {filteredGames.length > 0 && (
              <Link
                to={`/games/${activeGame.slug}`}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#F6EDD6] hover:bg-white text-[#171510] pl-2 pr-5 py-1.5 shadow-xl transition-transform active:scale-95"
              >
                <span className="w-7 h-7 rounded-full bg-[#2563EB] text-[#FFFDF7] flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 fill-current" />
                </span>
                <span className="font-mono text-xs font-bold uppercase tracking-wider">
                  {activeGame.title}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}

            {/* Bottom-Right Direct Mode Switch Dots / Helper */}
            <div className="hidden md:flex items-center gap-2 rounded-full bg-[#0A0C10]/90 border border-white/15 px-3.5 py-2">
              {filteredGames.map((game, idx) => {
                const active = idx === clampedActiveIndex;
                return (
                  <button
                    key={game.slug}
                    type="button"
                    onClick={() => scrollToCardIndex(idx)}
                    aria-label={`Select ${game.title}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      active ? "w-6 bg-[#F4D35E]" : "w-2 bg-white/25 hover:bg-white/50"
                    }`}
                  />
                );
              })}
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#EAE0C4]/65 ml-1">
                Click / Scroll
              </span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Bottom Editorial Strip & Leaderboard Link */}
      <section className="bg-[var(--page-bg)] text-[var(--page-ink)] py-12 px-6 md:px-12">
        <div className="max-w-6xl mx-auto">
          <div className="rounded-3xl p-8 bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-2xl">
            <ContourPattern stroke="#60A5FA" opacity={0.09} className="absolute inset-0 w-full h-full" />
            <div className="relative z-10">
              <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#60A5FA] mb-1">
                Full-Frame Discord Activity Mode
              </div>
              <p className="text-[#EAE0C4]/80 text-xs sm:text-sm leading-relaxed max-w-xl">
                Every arcade game opens inside a clean distraction-free viewport tuned to your exact screen size — click Exit Game anytime to return.
              </p>
            </div>
            <Link
              to="/leaderboard"
              className="relative z-10 rounded-full px-6 py-3 bg-[#F6EDD6] text-[#171510] font-mono text-xs font-bold uppercase tracking-widest hover:bg-white transition-colors whitespace-nowrap"
            >
              View Global Leaderboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
