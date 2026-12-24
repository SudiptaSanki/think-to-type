import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CheckCircle2, Sparkles, Search, ArrowRight,
} from "lucide-react";
import { ORDERED_CURRICULUM_LESSONS } from "@/lib/curriculum";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import { ContourPattern, StarburstMark } from "@/components/TactileMotifs";

// Plant SVG Icons for different growth stages
const SeedIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 18C12 18 10 16 10 13C10 10 12 8 12 8C12 8 14 10 14 13C14 16 12 18 12 18Z" />
    <path d="M12 18V22" />
  </svg>
);

const SproutIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M7 20h10" />
    <path d="M10 20c5.5-1.5 5.5-5.5 5.5-8.5 0-2.5-2.5-4-2.5-4 0 0-1.5 3.5.5 6.5" />
    <path d="M10 20c-3-1-4-3.5-4-6.5 0-3 2.5-5 2.5-5 0 0-1 4 1 6" />
  </svg>
);

const PlantIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M7 20h10" />
    <path d="M12 20v-8" />
    <path d="M12 15c-3 0-5-2-5-5 0-2 2-3 2-3s1 2 1 4c0 2 2 2 2 2" />
    <path d="M12 12c3 0 5-2 5-5 0-2-2-3-2-3s-1 2-1 4c0 2-2 2-2 2" />
  </svg>
);

const BloomingIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M7 20h10" />
    <path d="M12 20v-8" />
    <path d="M12 15c-3 0-5-2-5-5 0-2 2-3 2-3s1 2 1 4c0 2 2 2 2 2" />
    <path d="M12 12c3 0 5-2 5-5 0-2-2-3-2-3s-1 2-1 4c0 2-2 2-2 2" />
    <circle cx="12" cy="5" r="2" fill="currentColor" opacity="0.5" />
    <circle cx="7" cy="8" r="1.5" fill="currentColor" opacity="0.5" />
    <circle cx="17" cy="8" r="1.5" fill="currentColor" opacity="0.5" />
  </svg>
);

const TreeIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 22v-8" />
    <path d="M6 14s-2-2-2-5c0-4 3-7 8-7s8 3 8 7c0 3-2 5-2 5" />
    <path d="M12 8v6" />
    <path d="M12 10l3-3" />
    <path d="M12 12l-3-3" />
  </svg>
);

export function LearnPage() {
  usePageMeta({
    title: "Touch Typing Academy & Lessons | Think to Type",
    description:
      "Learn touch typing step by step from home-row anchors (F and J) through top row, bottom row, numbers, interactive stories, and developer syntax.",
    path: "/learn",
  });
  const [selectedTrack, setSelectedTrack] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [completedSlugs, setCompletedSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("completedCurriculumLessons");
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const knownSlugs = new Set(ORDERED_CURRICULUM_LESSONS.map(lesson => lesson.slug));
          setCompletedSlugs([...new Set(parsed.filter((slug): slug is string => typeof slug === "string" && knownSlugs.has(slug)))]);
        }
      }
    } catch {}
  }, []);

  const tracks = [
    { id: "ALL", label: "All Tracks" },
    { id: "Foundations", label: "Foundations" },
    { id: "Speed", label: "Speed & Rhythm" },
    { id: "Stories", label: "Stories & Lore" },
    { id: "Code", label: "Developer Code" },
  ];

  const filteredLessons = ORDERED_CURRICULUM_LESSONS.filter(lesson => {
    if (selectedTrack !== "ALL" && lesson.track !== selectedTrack) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        lesson.title.toLowerCase().includes(q) ||
        lesson.desc.toLowerCase().includes(q) ||
        lesson.track.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const completionPercentage = Math.round(
    (completedSlugs.length / Math.max(1, ORDERED_CURRICULUM_LESSONS.length)) * 100
  );

  const getPlantData = (percent: number) => {
    if (percent < 15) return { stage: "Seed", Icon: SeedIcon, desc: "Start drilling home-row muscle memory!" };
    if (percent < 35) return { stage: "Sprout", Icon: SproutIcon, desc: "Muscle memory is sprouting cleanly." };
    if (percent < 60) return { stage: "Seedling", Icon: PlantIcon, desc: "Roots are growing steady. Keep going." };
    if (percent < 85) return { stage: "Blooming", Icon: BloomingIcon, desc: "Flourishing cadence across rows." };
    return { stage: "Mature Tree", Icon: TreeIcon, desc: "Mastery achieved. Unshakable form." };
  };

  const plantData = getPlantData(completionPercentage);
  const PlantIconComp = plantData.Icon;

  return (
    <div className="flex flex-col">
      {/* Academy Poster Hero Banner (Obsidian + Signature Neon Green #D8FF3E Accent) */}
      <section className="-mt-[61px] pt-24 pb-16 px-6 md:px-12 bg-[#14130F] text-[#F6EDD6] relative overflow-hidden">
        <ContourPattern stroke="#D8FF3E" opacity={0.11} className="absolute inset-0 w-full h-full" />

        <div className="relative z-10 max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div className="flex-1">
            <div className="flex items-start gap-4 mb-4">
              <StarburstMark className="w-10 h-10 text-[#D8FF3E] shrink-0 mt-1" />
              <h1 className="text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight uppercase leading-[0.94] text-[#FFFDF7]">
                Typing
                <br />
                <span className="text-[#D8FF3E]">Academy</span>
              </h1>
            </div>

            <p className="text-[#EAE0C4]/80 text-base md:text-lg max-w-xl leading-relaxed">
              Progress through structured finger-placement drills, high-frequency N-grams, developer code sequences, and branching interactive stories.
            </p>
          </div>

          {/* Tilted Floating Neon-Green #D8FF3E Growth & Progress Ticket */}
          <motion.div
            whileHover={{ rotate: 0, y: -5 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="w-full lg:w-[340px] shrink-0 rounded-3xl bg-[#D8FF3E] text-[#14130F] p-6 rotate-[-2deg] shadow-[0_26px_60px_-20px_rgba(0,0,0,0.75)] relative overflow-hidden"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Academy Progress
              </span>
              <span className="rounded-full bg-[#14130F] text-[#D8FF3E] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums">
                {completionPercentage}%
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-[#14130F]/15 border border-[#14130F]/20 overflow-hidden mb-3">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${completionPercentage}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 20 }}
                className="h-full bg-[#14130F] rounded-full"
              />
            </div>

            <div className="font-mono text-[11px] font-semibold text-[#14130F]/80 mb-5">
              {completedSlugs.length} of {ORDERED_CURRICULUM_LESSONS.length} lessons completed
            </div>

            <div className="pt-4 border-t border-[#14130F]/15 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#14130F] text-[#D8FF3E] flex items-center justify-center shrink-0">
                <PlantIconComp className="w-6 h-6" />
              </div>
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest">
                  Stage: {plantData.stage}
                </div>
                <div className="text-xs font-medium text-[#14130F]/80 leading-snug mt-0.5">
                  {plantData.desc}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Curriculum Cards Stage (Charcoal in Dark Mode, Cream in Light Mode) */}
      <section className="bg-[var(--page-bg)] text-[var(--page-ink)] py-14 md:py-20 px-6 md:px-12 flex-1">
        <div className="max-w-6xl mx-auto">
          {/* Filter and Search Bar */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 mb-10 pb-6 border-b border-[var(--page-border)]">
            <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] p-1.5 shadow-md">
              {tracks.map(t => {
                const active = selectedTrack === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTrack(t.id)}
                    className={`relative px-4 py-2 font-mono text-xs uppercase tracking-widest transition-colors cursor-pointer ${
                      active ? "text-[#14130F] font-bold" : "text-[#EAE0C4]/80 rounded-xl hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="learn-track-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[#D8FF3E]"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-[var(--page-ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search lessons & stories..."
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] font-mono text-xs placeholder:text-[var(--page-ink-muted)] focus:outline-none focus:border-[#D8FF3E] transition-colors"
              />
            </div>
          </div>

          {/* Animated Obsidian Lesson Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredLessons.map((lesson, idx) => {
              const isDone = completedSlugs.includes(lesson.slug);

              return (
                <motion.div
                  key={lesson.slug}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -8, scale: 1.01 }}
                  transition={{
                    opacity: { duration: 0.25, delay: Math.min(idx * 0.03, 0.25) },
                    y: { type: "spring", stiffness: 360, damping: 24 },
                  }}
                  className="rounded-3xl flex flex-col justify-between p-6 border border-[var(--elevated-obsidian-border)] bg-[var(--elevated-obsidian)] text-[#F6EDD6] group hover:border-[#D8FF3E] hover:shadow-[0_24px_48px_-20px_rgba(0,0,0,0.65)] transition-colors duration-200 relative overflow-hidden"
                >
                  {/* Animated Neon-Green Top Sweep */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-[#D8FF3E] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300" />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="rounded-lg font-mono text-[10px] uppercase tracking-widest px-2.5 py-1 border border-white/15 bg-white/5 text-[#EAE0C4]">
                        {lesson.track}
                      </span>

                      <div className="flex items-center gap-2">
                        {isDone && (
                          <span className="rounded-lg flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#14130F] bg-[#D8FF3E] px-2.5 py-0.5">
                            <CheckCircle2 className="w-3 h-3" /> Mastered
                          </span>
                        )}
                        <span
                          className={`rounded-lg font-mono text-[10px] uppercase tracking-widest px-2 py-0.5 border ${
                            lesson.difficulty === "Easy"
                              ? "text-[#D8FF3E] border-[#D8FF3E]/35 bg-[#D8FF3E]/10"
                              : lesson.difficulty === "Medium"
                                ? "text-[#F4D35E] border-[#F4D35E]/35 bg-[#F4D35E]/10"
                                : "text-[#FF6B2B] border-[#FF6B2B]/40 bg-[#FF6B2B]/15"
                          }`}
                        >
                          {lesson.difficulty}
                        </span>
                      </div>
                    </div>

                    <h3 className="text-xl font-bold tracking-tight uppercase mb-2 text-[#FFFDF7] group-hover:text-[#D8FF3E] transition-colors">
                      {lesson.title}
                    </h3>

                    <p className="text-[#EAE0C4]/75 text-sm leading-relaxed mb-6 line-clamp-3">
                      {lesson.desc}
                    </p>

                    {lesson.targetKeys && lesson.targetKeys.length > 0 && (
                      <div className="mb-6">
                        <span className="font-mono text-[10px] uppercase text-[#9196A1] tracking-widest block mb-2">
                          Target Focus Keys
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {lesson.targetKeys.map(k => (
                            <span
                              key={k}
                              className="rounded-md font-mono text-xs font-bold px-2.5 py-1 border border-[#D8FF3E]/35 border-b-[3px] border-b-[#D8FF3E]/50 bg-[#221F17] text-[#F6EDD6] group-hover:border-[#D8FF3E] transition-colors"
                            >
                              {k}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between border-t border-white/10 pt-4 mb-4 font-mono text-[11px] text-[#9196A1]">
                      <span>Target: {lesson.targetWpm} WPM</span>
                      <span>Accuracy: {lesson.minAccuracy}%</span>
                      <span>{lesson.duration}</span>
                    </div>

                    <Link
                      to={`/learn/${lesson.slug}`}
                      className="flex items-center justify-center gap-2 w-full rounded-full font-mono text-xs tracking-wider uppercase px-6 py-3 bg-white/10 text-[#F6EDD6] group-hover:bg-[#D8FF3E] group-hover:text-[#14130F] transition-all font-bold"
                    >
                      {isDone ? "Review Module" : lesson.isStory ? "Read & Type Story" : "Start Lesson"}{" "}
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Neon Green Bottom Freeform Practice Callout */}
          <div className="mt-16 rounded-3xl p-8 bg-[#D8FF3E] text-[#14130F] flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-xl">
            <ContourPattern stroke="#14130F" opacity={0.1} className="absolute inset-0 w-full h-full" />
            <div className="relative z-10">
              <h4 className="font-mono text-sm font-bold uppercase tracking-widest mb-1">
                Freeform Practice Mode
              </h4>
              <p className="text-[#14130F]/80 text-xs sm:text-sm leading-relaxed max-w-xl font-medium">
                Want to test your overall speed with customizable timers, punctuation, and live telemetry graphs without guided drills?
              </p>
            </div>
            <Link
              to="/practice"
              className="relative z-10 px-7 py-3.5 rounded-full bg-[#14130F] text-[#D8FF3E] font-mono text-xs uppercase tracking-wider font-bold hover:bg-black transition-transform hover:scale-[1.03] whitespace-nowrap"
            >
              Launch Open Practice
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
