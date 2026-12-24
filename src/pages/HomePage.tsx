import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Binary,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Minus,
  Play,
  Plus,
  Rocket,
  Swords,
  Target,
  Trophy,
  Zap,
  Brain,
} from "lucide-react";
import { HeroKeyboardStage, type HeroStageMode } from "@/components/HeroKeyboardStage";
import { ContourPattern, StarburstMark } from "@/components/TactileMotifs";
import { usePageMeta } from "@/lib/seo/usePageMeta";

const HERO_KEYBOARD_BG =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80";

const HERO_MODES: Array<{
  id: HeroStageMode;
  label: string;
  href: string;
  cta: string;
}> = [
  { id: "practice", label: "Practice Sprint", href: "/practice", cta: "Start Typing Test" },
  { id: "academy", label: "Guided Academy", href: "/learn", cta: "Browse Lessons" },
  { id: "arcade", label: "Arcade Modes", href: "/games", cta: "Open Arcade Hub" },
];

const WHY_ITEMS = [
  {
    id: "form",
    title: "Home-Row Muscle Memory",
    desc: "Anchor on F and J with guided visual key cues before pushing raw speed so mistakes drop before velocity climbs.",
    metricA: "F & J Anchors",
    metricB: "98.4% Acc",
    curvePath: "M 14 140 C 60 132, 95 95, 145 78 C 195 62, 240 36, 290 22",
    dotY: 78,
  },
  {
    id: "code",
    title: "Real Prose & Code Snippets",
    desc: "Switch directly between English essays, JavaScript, Python, and HTML braces without leaving the typing flow.",
    metricA: "4 Modes",
    metricB: "Custom Timers",
    curvePath: "M 14 134 C 70 112, 118 118, 162 72 C 210 30, 248 42, 290 18",
    dotY: 72,
  },
  {
    id: "telemetry",
    title: "Per-Second Speed Breakdown",
    desc: "Inspect net WPM, raw keystrokes, burst intervals, and key-error heatmaps right after every completed round.",
    metricA: "Second-by-Second",
    metricB: "Error Heatmap",
    curvePath: "M 14 144 C 58 110, 110 88, 158 64 C 206 42, 246 28, 290 16",
    dotY: 64,
  },
];

const RETURN_SLIDES = [
  {
    heading: "Timed Sprints",
    body: "Run deterministic 15s, 30s, 60s, or 120s tests with instant net vs raw speed tracking and clean error breakdowns.",
    primaryBig: "98%",
    primaryLabel: "Target Accuracy",
    goldBig: "114",
    goldUnit: "wpm",
    goldLabel: "Peak Cadence",
    ctaHref: "/practice",
    ctaText: "Run Speed Test",
  },
  {
    heading: "Guided Lessons",
    body: "Step through twenty progressive modules spanning foundations, upper/bottom rows, N-grams, stories, and syntax.",
    primaryBig: "20+",
    primaryLabel: "Lesson Modules",
    goldBig: "4",
    goldUnit: "tracks",
    goldLabel: "Skill Paths",
    ctaHref: "/learn",
    ctaText: "Explore Lessons",
  },
  {
    heading: "Verified Standings",
    body: "Save run summaries locally or sign in with Google or GitHub to claim a public handle and post verified scores.",
    primaryBig: "5",
    primaryLabel: "Arcade Games",
    goldBig: "0ms",
    goldUnit: "lag",
    goldLabel: "Web Audio Synth",
    ctaHref: "/leaderboard",
    ctaText: "View Leaderboard",
  },
];

const GUIDED_DECK = [
  {
    step: "01",
    title: "Foundations & Home Row",
    tag: "Beginner",
    slug: "home-row-anchors",
    keys: ["A", "S", "D", "F", "J", "K", "L", ";"],
    targetWpm: "30 WPM",
    desc: "Anchor index fingers on F and J, build home-row reach without glancing down.",
    sliceColor: "#FF6B2B",
  },
  {
    step: "02",
    title: "Upper Row Reach",
    tag: "Reach",
    slug: "upper-row-reach",
    keys: ["Q", "W", "E", "R", "U", "I", "O", "P"],
    targetWpm: "40 WPM",
    desc: "Extend cleanly to the top alpha row while returning fingers immediately to home.",
    sliceColor: "#FF844D",
  },
  {
    step: "03",
    title: "Bottom Row Basics",
    tag: "Control",
    slug: "bottom-row-basics",
    keys: ["Z", "X", "C", "V", "N", "M", ",", "."],
    targetWpm: "45 WPM",
    desc: "Master crisp downward curls without twisting wrists or dropping punctuation accuracy.",
    sliceColor: "#FFA073",
  },
  {
    step: "04",
    title: "High-Frequency N-Grams",
    tag: "Rhythm",
    slug: "common-ngrams",
    keys: ["T", "H", "E", "I", "N", "R"],
    targetWpm: "60 WPM",
    desc: "Chain common letter pairs into continuous rhythmic chord motions across bursts.",
    sliceColor: "#FFC39F",
  },
  {
    step: "05",
    title: "Interactive Stories",
    tag: "Endurance",
    slug: "story-enchanted-forest",
    keys: ["Shift", ".", ",", "Space"],
    targetWpm: "55 WPM",
    desc: "Sustain calm focus across narrative chapters with realistic capitalization and flow.",
    sliceColor: "#EFE0BF",
  },
  {
    step: "06",
    title: "Developer Code Syntax",
    tag: "Code",
    slug: "developer-syntax",
    keys: ["{", "}", "(", ")", "=", ">"],
    targetWpm: "50 WPM",
    desc: "Drill curly braces, arrow functions, and boolean chains used in everyday coding.",
    sliceColor: "#171510",
  },
];

const ARCADE_MODES = [
  {
    title: "Typing Ninja",
    slug: "typing-ninja",
    icon: Swords,
    category: "Reflexes",
    difficulty: "Easy",
    desc: "Clear falling words cleanly before they reach the bottom. Keep streaks alive for score multipliers.",
    previewLabel: "STREAK MULTIPLIER ×4",
    sampleCue: "slash >> precision",
  },
  {
    title: "Word Race",
    slug: "word-race",
    icon: Gauge,
    category: "Pacing",
    difficulty: "Medium",
    desc: "Race four parallel lanes against steady computer pacers with live speed readouts.",
    previewLabel: "LANE 1 PACE · 88 WPM",
    sampleCue: "cadence :: finish line",
  },
  {
    title: "Asteroid Defense",
    slug: "asteroid-defense",
    icon: Rocket,
    category: "Targeting",
    difficulty: "Hard",
    desc: "Lock on to incoming targets and finish each sequence before your shield perimeter drops.",
    previewLabel: "SHIELD LOCK · TARGET ACTIVE",
    sampleCue: "intercept [vector-7]",
  },
  {
    title: "Word Puzzle",
    slug: "word-puzzle",
    icon: Brain,
    category: "Recall",
    difficulty: "Medium",
    desc: "Unscramble shuffled vocabulary tiles with optional hints inside a focused sixty-second round.",
    previewLabel: "60S SCRAMBLE ROUND",
    sampleCue: "r h y t h m -> rhythm",
  },
  {
    title: "Number Matrix",
    slug: "number-game",
    icon: Binary,
    category: "Numpad",
    difficulty: "Hard",
    desc: "Build speed across the top number row and right-hand keypad without glancing down.",
    previewLabel: "TOP ROW + KEYPAD DRILL",
    sampleCue: "4829 · 7031 · 9504",
  },
];

export function HomePage() {
  usePageMeta({
    title: "Think to Type | Free Typing Speed Test, Academy & Arcade",
    description:
      "Measure WPM and accuracy with distraction-free typing tests, guided touch-typing lessons, code drills, and five typing arcade games. Free with no sign-up required.",
    path: "/",
  });
  const [heroMode, setHeroMode] = useState<HeroStageMode>("practice");
  const [openWhyIndex, setOpenWhyIndex] = useState(0);
  const [returnSlideIndex, setReturnSlideIndex] = useState(0);
  const [activeDeckIndex, setActiveDeckIndex] = useState(0);
  const [activeArcadeIndex, setActiveArcadeIndex] = useState(1);

  const activeHeroMeta = HERO_MODES.find((m) => m.id === heroMode) ?? HERO_MODES[0];
  const activeWhy = WHY_ITEMS[openWhyIndex];
  const activeSlide = RETURN_SLIDES[returnSlideIndex];
  const activeLesson = GUIDED_DECK[activeDeckIndex];

  const stepSlide = (delta: number) => {
    setReturnSlideIndex((prev) => (prev + delta + RETURN_SLIDES.length) % RETURN_SLIDES.length);
  };

  return (
    <div className="flex flex-col">
      {/* ================================================================= */}
      {/* 1. POSTER HERO (Original Bg Image + Vermilion Tint + 3D Keyboard) */}
      {/* ================================================================= */}
      <section
        className="-mt-[61px] pt-24 sm:pt-28 pb-0 relative overflow-hidden bg-[#FF6B2B]"
        style={{
          backgroundImage: `linear-gradient(125deg, rgba(255, 107, 43, 0.92) 0%, rgba(214, 72, 22, 0.88) 48%, rgba(23, 21, 16, 0.88) 100%), url('${HERO_KEYBOARD_BG}')`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <ContourPattern
          stroke="#171510"
          opacity={0.14}
          className="absolute inset-0 w-full h-full"
        />

        {/* Oversized Editorial Watermark Word */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -top-4 left-0 right-0 text-center font-bold uppercase tracking-tighter leading-[0.82] text-[18vw] lg:text-[13rem] text-[#F6EDD6]/15 overflow-hidden whitespace-nowrap"
        >
          THINK TO TYPE
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-12 pb-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            {/* Hero Left Copy & CTAs */}
            <div className="lg:col-span-6">
              <h1 className="text-4xl sm:text-5xl xl:text-[3.85rem] font-bold uppercase tracking-tight leading-[0.95] text-[#FFFDF7] mb-5 drop-shadow-[0_4px_24px_rgba(23,21,16,0.35)]">
                Build steady speed.
                <br />
                <span className="text-[#F6EDD6]/90 font-semibold">
                  Type without looking down.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#FFF7E6]/90 max-w-xl mb-8 leading-relaxed">
                Practice timed prose and code tests, learn touch-typing reach on a tactile 3D keyboard, and sharpen reflexes across five playable arcade modes.
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <Link
                  to={activeHeroMeta.href}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#171510] text-[#F6EDD6] font-semibold text-sm uppercase tracking-wider hover:bg-black hover:scale-[1.02] transition-all shadow-[0_14px_30px_-10px_rgba(23,21,16,0.7)]"
                >
                  <Target className="w-4 h-4 text-[#FF6B2B]" />
                  {activeHeroMeta.cta}
                </Link>

                {activeHeroMeta.href !== "/learn" && (
                  <Link
                    to="/learn"
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#F6EDD6] text-[#171510] text-sm font-semibold hover:bg-white transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[#FF6B2B]" />
                    Browse Lessons
                  </Link>
                )}

                <Link
                  to="/games"
                  className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#FFF7E6] hover:text-white transition-colors"
                >
                  Play Arcade
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Hero Right 3D Mechanical Keyboard */}
            <div className="lg:col-span-6">
              <HeroKeyboardStage activeMode={heroMode} />
            </div>
          </div>
        </div>

        {/* Carved Bottom-Left Mode Switcher Tab Box (Hover previews 3D deck; click navigates directly) */}
        <div className="relative z-10 max-w-7xl mx-auto px-0 sm:px-6 md:px-12">
          <div className="w-full sm:w-[340px] rounded-t-3xl sm:rounded-tr-3xl sm:rounded-tl-2xl bg-[var(--page-bg)] p-3 sm:p-3.5 shadow-[0_-10px_30px_rgba(23,21,16,0.18)]">
            <div className="flex flex-col gap-1">
              {HERO_MODES.map((mode) => {
                const isSelected = heroMode === mode.id;
                return (
                  <Link
                    key={mode.id}
                    to={mode.href}
                    onMouseEnter={() => setHeroMode(mode.id)}
                    onFocus={() => setHeroMode(mode.id)}
                    onClick={() => setHeroMode(mode.id)}
                    className={`relative flex items-center justify-between px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-colors text-left cursor-pointer ${
                      isSelected ? "text-[#F6EDD6]" : "text-[var(--page-ink)] hover:bg-black/[0.06] dark:hover:bg-white/10"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="hero-mode-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[#171510] dark:bg-[#252833] border border-transparent dark:border-white/15"
                      />
                    )}
                    <span className="relative z-10">{mode.label}</span>
                    <ArrowRight
                      className={`relative z-10 w-3.5 h-3.5 transition-colors ${
                        isSelected ? "text-[#FF6B2B]" : "text-[var(--page-ink-muted)]"
                      }`}
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. EDITORIAL BAND — ACCORDION + FLOATING TILTED CHART CARD        */}
      {/* ================================================================= */}
      <section className="bg-[var(--page-bg)] text-[var(--page-ink)] py-20 md:py-28 px-6 md:px-12 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none hidden lg:block absolute right-6 top-16 font-bold uppercase tracking-tighter text-[11rem] leading-none text-[#171510]/[0.05] dark:text-white/[0.04]"
        >
          FLOW
        </div>

        <div className="max-w-7xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Column: Poster Heading + Interactive Accordion */}
          <div className="lg:col-span-6">
            <h2 className="text-4xl sm:text-5xl font-bold uppercase tracking-tight leading-[0.95] mb-8">
              Why deliberate
              <br />
              <span className="text-[#FF6B2B]">typing training</span>
              <br />
              actually sticks!
            </h2>

            <div className="flex flex-col gap-3">
              {WHY_ITEMS.map((item, idx) => {
                const isOpen = openWhyIndex === idx;
                return (
                  <motion.div
                    key={item.id}
                    layout
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    className={`rounded-2xl overflow-hidden border transition-colors ${
                      isOpen
                        ? "bg-[var(--elevated-obsidian)] text-[#F6EDD6] border-[var(--elevated-obsidian-border)] shadow-[0_18px_36px_-18px_rgba(0,0,0,0.65)]"
                        : "bg-transparent text-[var(--page-ink)] border-[var(--page-border)] hover:border-[#FF6B2B]/55"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenWhyIndex(idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="font-semibold text-sm sm:text-base flex items-center gap-3">
                        <span className="text-[#FF6B2B]">
                          {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        </span>
                        {item.title}
                      </span>
                      <span
                        className={`font-mono text-[11px] uppercase ${
                          isOpen ? "text-[#EAE0C4]/70" : "text-[var(--page-ink-muted)]"
                        }`}
                      >
                        0{idx + 1}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <p className="px-5 pb-5 pl-12 text-xs sm:text-sm text-[#EAE0C4]/85 leading-relaxed">
                            {item.desc}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Tilted Floating Orange Telemetry Card */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-end">
            <motion.div
              whileHover={{ rotate: 0, y: -6 }}
              transition={{ type: "spring", stiffness: 280, damping: 22 }}
              className="relative w-full max-w-md rounded-3xl bg-[#FF6B2B] text-[#FFFDF7] p-6 sm:p-7 rotate-[-2deg] shadow-[0_28px_60px_-20px_rgba(23,21,16,0.45)] overflow-hidden"
            >
              <ContourPattern stroke="#FFFDF7" opacity={0.14} className="absolute inset-0 w-full h-full" />

              <div className="relative z-10 grid grid-cols-12 gap-4 items-center">
                <div className="col-span-7 border-r border-dashed border-white/40 pr-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FFF7E6]/85 mb-2">
                    Telemetry Snapshot
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold uppercase leading-tight mb-5">
                    Steady Rhythm Beats Rushing
                  </h3>

                  <div className="space-y-2.5">
                    <div className="inline-flex items-center gap-2 rounded-lg bg-[#171510] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F6EDD6]">
                      <span>{activeWhy.metricA}</span>
                      <span className="rounded bg-[#F4D35E] px-1.5 py-0.5 text-[#171510] font-bold">
                        LIVE
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-lg bg-[#171510]/85 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#F6EDD6]">
                      <span>{activeWhy.metricB}</span>
                      <span className="rounded bg-[#F6EDD6] px-1.5 py-0.5 text-[#171510] font-bold">
                        TRACKED
                      </span>
                    </div>
                  </div>
                </div>

                {/* Animated SVG Curve Sparkline */}
                <div className="col-span-5">
                  <svg viewBox="0 0 300 160" className="w-full h-36 overflow-visible">
                    <motion.path
                      key={activeWhy.id}
                      d={activeWhy.curvePath}
                      fill="none"
                      stroke="#FFF8E8"
                      strokeWidth="5"
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                    />
                    <motion.path
                      d="M 14 148 L 290 48"
                      fill="none"
                      stroke="#F4D35E"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray="6 6"
                      initial={{ pathLength: 0 }}
                      whileInView={{ pathLength: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8 }}
                    />
                    <circle cx="155" cy={activeWhy.dotY} r="9" fill="#171510" stroke="#FFFDF7" strokeWidth="4" />
                    <circle cx="290" cy="20" r="8" fill="#F4D35E" stroke="#171510" strokeWidth="3" />
                  </svg>
                </div>
              </div>
            </motion.div>

            <p className="text-xs sm:text-sm text-[var(--page-ink-muted)] max-w-md mt-6 leading-relaxed">
              Every keystroke records clean velocity, accuracy, and timing data locally in your browser—and optionally syncs verified sprints when you sign in.
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. FLOATING OBSIDIAN SHOWCASE + TILTED FLOATING METRIC CARDS      */}
      {/* ================================================================= */}
      <section className="bg-[var(--page-bg)] pb-20 md:pb-28 px-6 md:px-12">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Dark Bento Card */}
          <div className="lg:col-span-9 rounded-[28px] bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-7 sm:p-10 relative overflow-hidden">
            <ContourPattern stroke="#F6EDD6" opacity={0.07} className="absolute inset-0 w-full h-full" />

            <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-6">
                <h3 className="text-3xl sm:text-4xl font-bold uppercase leading-[0.95] mb-6">
                  Practice
                  <br />
                  Returns
                </h3>

                {/* Overlapping Tilted Floating Metric Tickets */}
                <div className="relative h-48 sm:h-52 flex items-end pt-4">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={returnSlideIndex}
                      initial={{ opacity: 0, y: 14, rotate: -6 }}
                      animate={{ opacity: 1, y: 0, rotate: -3 }}
                      exit={{ opacity: 0, y: -12, rotate: -8 }}
                      transition={{ type: "spring", stiffness: 280, damping: 24 }}
                      className="w-44 sm:w-48 rounded-2xl bg-[#FFFDF7] text-[#171510] p-5 shadow-2xl border border-[#171510]/10 z-10"
                    >
                      <div className="flex justify-end gap-1 mb-4">
                        <span className="w-0.5 h-3 bg-[#FF6B2B]" />
                        <span className="w-0.5 h-3 bg-[#FF6B2B]" />
                        <span className="w-0.5 h-3 bg-[#FF6B2B]" />
                      </div>
                      <div className="text-4xl sm:text-5xl font-bold font-mono tracking-tight tabular-nums">
                        {activeSlide.primaryBig}
                      </div>
                      <div className="text-xs text-[#171510]/65 font-medium mt-1">
                        {activeSlide.primaryLabel}
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`gold-${returnSlideIndex}`}
                      initial={{ opacity: 0, x: 18, rotate: 8 }}
                      animate={{ opacity: 1, x: 0, rotate: 4 }}
                      exit={{ opacity: 0, x: -12, rotate: 2 }}
                      transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.04 }}
                      className="-ml-6 mb-2 w-40 sm:w-44 rounded-2xl bg-[#F4D35E] text-[#171510] p-5 shadow-xl z-20"
                    >
                      <div className="flex items-center gap-1 mb-4">
                        <span className="h-1 flex-1 rounded bg-[#171510]/80" />
                        <span className="h-1 flex-1 rounded bg-[#171510]/80" />
                        <span className="h-1 flex-1 rounded bg-[#171510]/25" />
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl sm:text-4xl font-bold font-mono tracking-tight tabular-nums">
                          {activeSlide.goldBig}
                        </span>
                        <span className="font-mono text-xs uppercase font-bold">
                          {activeSlide.goldUnit}
                        </span>
                      </div>
                      <div className="text-xs text-[#171510]/70 font-medium mt-1">
                        {activeSlide.goldLabel}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Right Narrative + Circular Carousel Buttons */}
              <div className="md:col-span-6 flex flex-col justify-between gap-6">
                <div>
                  <div className="font-mono text-xs uppercase tracking-widest text-[#FF6B2B] mb-2">
                    0{returnSlideIndex + 1} / {activeSlide.heading}
                  </div>
                  <p className="text-sm sm:text-base text-[#EAE0C4]/85 leading-relaxed">
                    {activeSlide.body}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/10">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => stepSlide(-1)}
                      aria-label="Previous training highlight"
                      className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center text-[#F6EDD6] hover:border-[#FF6B2B] hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepSlide(1)}
                      aria-label="Next training highlight"
                      className="w-10 h-10 rounded-full bg-[#FF6B2B] flex items-center justify-center text-[#171510] hover:bg-[#FF844D] transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <Link
                    to={activeSlide.ctaHref}
                    className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#F6EDD6] hover:text-[#FF6B2B] transition-colors"
                  >
                    {activeSlide.ctaText}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Textured Vermilion Side Accent Pillar (Matches FinFLO Bento Accent) */}
          <div className="hidden lg:flex lg:col-span-3 rounded-[28px] bg-[#FF6B2B] text-[#171510] p-7 relative overflow-hidden flex-col justify-between">
            <ContourPattern stroke="#FFFDF7" opacity={0.18} className="absolute inset-0 w-full h-full" />
            <div className="relative z-10">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] font-bold">
                Zero Paywall
              </div>
              <div className="text-3xl font-bold uppercase leading-[0.95] mt-2 text-[#FFFDF7]">
                Practice Locally or Synced
              </div>
            </div>

            <Link
              to="/practice"
              className="relative z-10 inline-flex items-center justify-between rounded-2xl bg-[#171510] text-[#F6EDD6] px-4 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-black transition-colors"
            >
              Open Practice
              <ArrowRight className="w-4 h-4 text-[#FF6B2B]" />
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 4. GUIDED TOUCH TYPING — 3D FANNED PERSPECTIVE CARD DECK          */}
      {/* ================================================================= */}
      <section className="bg-[var(--page-bg)] text-[var(--page-ink)] pb-20 md:pb-28 px-6 md:px-12 border-b border-[var(--page-border)]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <h2 className="text-4xl sm:text-5xl xl:text-6xl font-bold uppercase tracking-tight leading-[0.94]">
              Guided Touch
              <br />
              <span className="text-[#FF6B2B]">Typing</span> By The Numbers.
            </h2>
            <p className="text-sm text-[var(--page-ink-muted)] max-w-sm leading-relaxed">
              Every key press in our curriculum lights an interactive mechanical guide with finger anchors before raw speed starts.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Starburst + Selected Module Detail */}
            <div className="lg:col-span-5 flex flex-col items-start">
              <StarburstMark className="w-12 h-12 text-[#FF6B2B] mb-5" />

              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#FF6B2B] font-semibold mb-2">
                {activeLesson.step} · {activeLesson.tag} · {activeLesson.targetWpm}
              </span>

              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight mb-3">
                {activeLesson.title}
              </h3>

              <p className="text-sm sm:text-base text-[var(--page-ink-muted)] leading-relaxed mb-5 max-w-md">
                {activeLesson.desc}
              </p>

              <div className="flex flex-wrap gap-1.5 mb-7">
                {activeLesson.keys.map((k) => (
                  <span
                    key={k}
                    className="rounded-md bg-[var(--card-surface-alt)] border border-[var(--page-border)] border-b-[3px] px-2.5 py-1 font-mono text-xs font-bold text-[var(--page-ink)]"
                  >
                    {k}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to={`/learn/${activeLesson.slug}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#171510] dark:bg-[#252833] border border-transparent dark:border-white/15 text-[#F6EDD6] px-6 py-3 text-xs font-bold uppercase tracking-wider hover:bg-[#FF6B2B] hover:text-[#171510] transition-colors"
                >
                  Start {activeLesson.tag} Drill
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/learn"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--page-ink-muted)] hover:text-[#FF6B2B] transition-colors"
                >
                  All 20+ Lessons
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Interactive Fanned 3D Perspective Deck */}
            <div className="lg:col-span-7 flex flex-col items-center lg:items-end">
              <div className="perspective-keyboard w-full max-w-xl py-4">
                <div className="flex items-end justify-center sm:justify-end gap-0 px-2">
                  {GUIDED_DECK.map((slice, idx) => {
                    const isActive = idx === activeDeckIndex;
                    return (
                      <motion.button
                        key={slice.slug}
                        type="button"
                        onMouseEnter={() => setActiveDeckIndex(idx)}
                        onClick={() => setActiveDeckIndex(idx)}
                        animate={{
                          y: isActive ? -18 : (idx % 2) * 3,
                          scale: isActive ? 1.07 : 1,
                          rotateY: -12,
                          zIndex: isActive ? 30 : 10 + idx,
                        }}
                        whileHover={{ y: -20, scale: 1.08 }}
                        transition={{ type: "spring", stiffness: 320, damping: 24 }}
                        style={{
                          backgroundColor: isActive ? "#171510" : slice.sliceColor,
                          color: isActive
                            ? "#F6EDD6"
                            : slice.sliceColor === "#171510"
                              ? "#F6EDD6"
                              : "#171510",
                        }}
                        aria-label={`Select Guided Lesson: ${slice.title}`}
                        className={`relative -ml-3 sm:-ml-4 first:ml-0 w-16 sm:w-24 h-44 sm:h-52 rounded-2xl border shadow-[0_18px_35px_-14px_rgba(23,21,16,0.45)] p-3 flex flex-col justify-between text-left cursor-pointer ${
                          isActive ? "border-[#FF6B2B] ring-2 ring-[#FF6B2B]/50" : "border-[#171510]/15"
                        }`}
                      >
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider opacity-85">
                          {slice.step}
                        </span>
                        <span className="font-semibold text-[11px] sm:text-xs leading-tight line-clamp-3">
                          {slice.title}
                        </span>
                        <span
                          className={`font-mono text-[9px] uppercase tracking-wider ${
                            isActive ? "text-[#FF6B2B]" : "opacity-70"
                          }`}
                        >
                          {slice.targetWpm}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex items-baseline gap-4">
                <span className="text-5xl sm:text-6xl font-bold font-mono tracking-tight tabular-nums text-[var(--page-ink)]">
                  20+
                </span>
                <span className="font-mono text-xs uppercase tracking-wider text-[var(--page-ink-muted)] max-w-[160px]">
                  Curriculum Drills &amp; Interactive Stories
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. FIVE PLAYABLE ARCADE MODES — INTERACTIVE EXPANDING STRIP ROWS  */}
      {/* ================================================================= */}
      <section className="bg-[var(--page-bg)] text-[var(--page-ink)] py-20 md:py-24 px-6 md:px-12">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#FF6B2B] font-semibold mb-2">
                Skill Games
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight">
                Five Playable Arcade Modes
              </h2>
            </div>

            <Link
              to="/games"
              className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest font-bold text-[var(--page-ink)] hover:text-[#FF6B2B] transition-colors shrink-0"
            >
              Open Arcade Hub <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="divide-y divide-[var(--page-border)] border-y border-[var(--page-border)]">
            {ARCADE_MODES.map((game, index) => {
              const Icon = game.icon;
              const isActive = index === activeArcadeIndex;

              return (
                <div
                  key={game.slug}
                  onMouseEnter={() => setActiveArcadeIndex(index)}
                  className="relative py-2"
                >
                  <div
                    onClick={() => setActiveArcadeIndex(index)}
                    className={`relative rounded-3xl px-5 sm:px-7 py-5 sm:py-6 transition-colors cursor-pointer ${
                      isActive ? "text-[#F6EDD6]" : "text-[var(--page-ink)] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="arcade-active-strip"
                        transition={{ type: "spring", stiffness: 360, damping: 32 }}
                        className="absolute inset-0 rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] overflow-hidden shadow-[0_22px_45px_-20px_rgba(0,0,0,0.75)]"
                      >
                        <ContourPattern
                          stroke="#F6EDD6"
                          opacity={0.07}
                          className="absolute inset-0 w-full h-full"
                        />
                      </motion.div>
                    )}

                    <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                      <div className="md:col-span-3 flex items-center gap-3">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isActive ? "bg-[#FF6B2B] text-[#171510]" : "bg-black/8 dark:bg-white/10 text-[#FF6B2B]"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="font-bold uppercase tracking-tight text-lg leading-tight">
                            {game.title}
                          </div>
                          <div
                            className={`font-mono text-[10px] uppercase tracking-wider ${
                              isActive ? "text-[#EAE0C4]/65" : "text-[var(--page-ink-muted)]"
                            }`}
                          >
                            {game.category} · {game.difficulty}
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-4">
                        <p
                          className={`text-xs sm:text-sm leading-relaxed ${
                            isActive ? "text-[#EAE0C4]/85" : "text-[var(--page-ink-muted)]"
                          }`}
                        >
                          {game.desc}
                        </p>
                      </div>

                      {/* Floating Tilted White/Cream Card inside Active Strip */}
                      <div className="md:col-span-4">
                        <AnimatePresence mode="wait">
                          {isActive ? (
                            <motion.div
                              key={game.slug}
                              initial={{ opacity: 0, y: 10, rotate: -3 }}
                              animate={{ opacity: 1, y: 0, rotate: -1.5 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ type: "spring", stiffness: 320, damping: 24 }}
                              className="rounded-2xl bg-[#FFFDF7] text-[#171510] p-4 shadow-xl border border-[#171510]/10"
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF6B2B]">
                                  {game.previewLabel}
                                </span>
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#171510]">
                                  <Zap className="w-3 h-3 text-[#FF6B2B]" /> Audio FX
                                </span>
                              </div>
                              <div className="font-mono text-xs bg-[#F6EDD6] rounded-lg px-2.5 py-1.5 text-[#171510] border border-[#171510]/10">
                                {game.sampleCue}
                              </div>
                            </motion.div>
                          ) : (
                            <div className="font-mono text-xs text-[var(--page-ink-muted)] hidden md:block">
                              {game.sampleCue}
                            </div>
                          )}
                        </AnimatePresence>
                      </div>

                      <div className="md:col-span-1 flex justify-end">
                        <Link
                          to={`/games/${game.slug}`}
                          aria-label={`Play ${game.title}`}
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                            isActive
                              ? "bg-[#FF6B2B] text-[#171510] hover:bg-[#FF844D] hover:scale-105"
                              : "border border-[var(--page-border)] text-[var(--page-ink)] hover:border-[#FF6B2B]"
                          }`}
                        >
                          {isActive ? <Play className="w-4 h-4 fill-current" /> : <Plus className="w-4 h-4" />}
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 6. CLOSING OBSIDIAN POSTER CTA BAND                               */}
      {/* ================================================================= */}
      <section className="bg-[#171510] text-[#F6EDD6] border-t border-white/10 py-20 md:py-24 px-6 md:px-12 relative overflow-hidden">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div>
            <h2 className="text-4xl sm:text-6xl font-bold uppercase tracking-tight leading-[0.94] mb-6">
              The Keys Are Ready.
              <br />
              <span className="text-[#FF6B2B]">The Pace Is Yours.</span>
            </h2>

            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                to="/practice"
                className="inline-flex items-center gap-2 rounded-full bg-[#FF6B2B] text-[#171510] px-7 py-3.5 font-bold text-sm uppercase tracking-wider hover:bg-[#FF844D] transition-colors"
              >
                Start Typing Test
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3.5 font-semibold text-sm text-[#F6EDD6] hover:border-[#FF6B2B] transition-colors"
              >
                <Trophy className="w-4 h-4 text-[#FF6B2B]" />
                View Leaderboard
              </Link>
            </div>
          </div>

          <StarburstMark className="w-16 h-16 sm:w-20 sm:h-20 text-[#FF6B2B] shrink-0" />
        </div>
      </section>
    </div>
  );
}
