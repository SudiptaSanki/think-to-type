import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { getGuideBySlug, TYPING_GUIDES } from "@/content/guides";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import { NotFoundPage } from "./NotFoundPage";

export function GuideArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const guide = slug ? getGuideBySlug(slug) : undefined;

  usePageMeta({
    title: guide ? `${guide.title} | Think to Type` : "Guide Not Found | Think to Type",
    description: guide?.summary ?? "Requested typing guide could not be found.",
    path: guide ? `/guides/${guide.slug}` : undefined,
    noindex: !guide,
  });

  if (!guide) {
    return <NotFoundPage />;
  }

  const index = TYPING_GUIDES.findIndex((g) => g.slug === guide.slug);
  const nextGuide = TYPING_GUIDES[(index + 1) % TYPING_GUIDES.length];

  return (
    <div className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full py-12 md:py-16 px-6 md:px-12">
      <article className="max-w-3xl mx-auto">
        <Link
          to="/guides"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--page-ink-muted)] hover:text-[#FF6B2B] mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Typing Guides
        </Link>

        <header className="mb-10 pb-8 border-b border-[var(--page-border)]">
          <div className="flex items-center gap-2 font-mono text-xs text-[var(--page-ink-muted)] mb-3">
            <Clock className="w-3.5 h-3.5 text-[#FF6B2B]" />
            <span>{guide.readingTime}</span>
            <span>·</span>
            <time dateTime={guide.publishedDate}>Updated {guide.publishedDate}</time>
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight mb-4">
            {guide.title}
          </h1>
          <p className="text-lg text-[var(--page-ink-muted)] leading-relaxed">
            {guide.summary}
          </p>
        </header>

        <div className="space-y-9">
          {guide.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-2xl font-bold tracking-tight mb-3">
                {section.heading}
              </h2>
              <div className="space-y-4 text-base text-[var(--page-ink)]/90 leading-relaxed">
                {section.paragraphs.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>
              {section.bullets && (
                <ul className="mt-4 space-y-2 list-disc list-inside text-base text-[var(--page-ink)]/90">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <aside className="mt-12 rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-7 shadow-lg">
          <h2 className="text-lg font-bold mb-2">Try it right now</h2>
          <p className="text-sm text-[#EAE0C4]/80 mb-5">
            Apply what you just read directly inside Think to Type. No login is required.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to={guide.relatedPracticeHref}
              className="px-5 py-2.5 rounded-full bg-[#FF6B2B] text-[#171510] font-mono text-xs font-bold hover:bg-[#FF844D] transition-colors"
            >
              {guide.relatedPracticeLabel}
            </Link>
            <Link
              to={`/learn/${guide.relatedLessonSlug}`}
              className="px-5 py-2.5 rounded-full border border-white/20 text-[#F6EDD6] font-mono text-xs font-semibold hover:border-[#FF6B2B] transition-colors"
            >
              {guide.relatedLessonLabel}
            </Link>
          </div>
        </aside>

        {nextGuide && nextGuide.slug !== guide.slug && (
          <nav aria-label="Next guide" className="mt-10 pt-6 border-t border-[var(--page-border)] flex justify-end">
            <Link
              to={`/guides/${nextGuide.slug}`}
              className="inline-flex items-center gap-2 text-sm font-semibold hover:text-[#FF6B2B] transition-colors"
            >
              Next: {nextGuide.title} <ArrowRight className="w-4 h-4" />
            </Link>
          </nav>
        )}
      </article>
    </div>
  );
}
