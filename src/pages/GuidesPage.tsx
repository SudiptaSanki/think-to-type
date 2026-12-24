import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { TYPING_GUIDES } from "@/content/guides";
import { usePageMeta } from "@/lib/seo/usePageMeta";

export function GuidesPage() {
  usePageMeta({
    title: "Typing Guides and Speed Improvement Tutorials | Think to Type",
    description:
      "Read practical guides on how WPM and accuracy work, touch-typing posture, finger zones, programmer typing drills, and breaking speed plateaus.",
    path: "/guides",
  });

  return (
    <div className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full py-12 md:py-16 px-6 md:px-12">
      <div className="max-w-5xl mx-auto">
        <header className="mb-12">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#FF6B2B] mb-3">
            <BookOpen className="w-4 h-4" />
            Typing Guides
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Practical typing guides
          </h1>
          <p className="text-base text-[var(--page-ink-muted)] max-w-2xl leading-relaxed">
            Clear explanations of typing metrics, finger placement, coding drills, and daily practice routines. Everything works right alongside our free practice tests and guided lessons.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {TYPING_GUIDES.map((guide) => (
            <article
              key={guide.slug}
              className="rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-7 flex flex-col justify-between shadow-lg hover:border-[#FF6B2B]/60 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-[#EAE0C4]/70 mb-3">
                  <Clock className="w-3.5 h-3.5 text-[#FF6B2B]" />
                  <span>{guide.readingTime}</span>
                  <span>·</span>
                  <time dateTime={guide.publishedDate}>{guide.publishedDate}</time>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-[#FFFDF7] mb-3 leading-snug">
                  <Link to={`/guides/${guide.slug}`} className="hover:text-[#FF6B2B] transition-colors">
                    {guide.title}
                  </Link>
                </h2>
                <p className="text-sm text-[#EAE0C4]/80 leading-relaxed mb-6">
                  {guide.summary}
                </p>
              </div>
              <Link
                to={`/guides/${guide.slug}`}
                className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#F4D35E] hover:text-[#FF6B2B] transition-colors"
              >
                Read guide <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </article>
          ))}
        </div>

        <section className="rounded-3xl bg-[var(--card-surface)] border border-[var(--page-border)] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold mb-1">Put these habits into practice</h2>
            <p className="text-sm text-[var(--page-ink-muted)]">
              Run a quick speed test or jump into a guided lesson without creating an account.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/practice"
              className="px-5 py-2.5 rounded-full bg-[#FF6B2B] text-[#171510] font-mono text-xs font-bold hover:bg-[#FF844D] transition-colors"
            >
              Start Typing Test
            </Link>
            <Link
              to="/learn"
              className="px-5 py-2.5 rounded-full border border-[var(--page-border)] text-[var(--page-ink)] font-mono text-xs font-semibold hover:border-[#FF6B2B] transition-colors"
            >
              Browse Lessons
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
