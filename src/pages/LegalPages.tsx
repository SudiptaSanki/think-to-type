import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "@/lib/seo/usePageMeta";

function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-[var(--page-bg)] text-[var(--page-ink)] min-h-full py-12 md:py-16 px-6 md:px-12">
      <article className="max-w-3xl mx-auto">
        <header className="mb-8 pb-6 border-b border-[var(--page-border)]">
          <h1 className="text-4xl font-bold tracking-tight mb-2">{title}</h1>
          {updated && (
            <p className="font-mono text-xs text-[var(--page-ink-muted)]">
              Last updated: {updated}
            </p>
          )}
        </header>
        <div className="space-y-6 text-base leading-relaxed text-[var(--page-ink)]/90">
          {children}
        </div>
      </article>
    </div>
  );
}

export function PrivacyPage() {
  usePageMeta({
    title: "Privacy Policy | Think to Type",
    description:
      "How Think to Type handles optional accounts, local browser storage, bot protection, and privacy-conscious aggregate analytics.",
    path: "/privacy",
  });

  return (
    <LegalShell title="Privacy Policy" updated="2026-12-21">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Core use without an account</h2>
        <p>
          You can use typing tests, guided touch-typing lessons, interactive stories, guides, and arcade mini-games without creating an account or signing in. Guest preferences, recent run history, personal bests, XP, and daily streaks stay in your browser using <code>localStorage</code> and are not tied to your identity.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Optional sign-in data</h2>
        <p>
          If you choose to sign in with Google or GitHub to claim a public username and submit verified leaderboard scores, Think to Type stores only the account identifier, display name, optional email address returned by the provider, profile avatar URL, chosen username, verified typing scores, and unlocked badges. Sessions use an opaque, random HttpOnly SameSite=Lax cookie; only a keyed hash of the token is stored server-side, never the token itself.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Bot protection and rate limiting</h2>
        <p>
          Sign-in initiation, account linking, and username changes use Cloudflare Turnstile to block automated abuse. Rate-limit checks temporarily store HMAC-hashed keys that expire automatically.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Privacy-conscious aggregate analytics</h2>
        <p>
          Think to Type records aggregate daily feature counts (such as test starts, completions, mode selections, and anonymous session dwell buckets) without storing IP addresses, raw browser user agents, cookies, or personal identifiers. Requests carrying Do Not Track or Global Privacy Control signals skip event reporting. If Cloudflare Web Analytics is enabled, it operates without cookies or cross-site tracking.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Advertising and future cookies</h2>
        <p>
          Think to Type does not currently serve third-party display ads. If advertising (such as Google AdSense) is introduced in the future, this policy will be updated beforehand with cookie disclosures, consent choices for EEA/UK/Switzerland visitors, and opt-out links.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Questions and data requests</h2>
        <p>
          To ask about privacy or request deletion of an account and its leaderboard entries, reach out via our <Link to="/contact" className="text-[#FF6B2B] underline">Contact page</Link>.
        </p>
      </section>
    </LegalShell>
  );
}

export function TermsPage() {
  usePageMeta({
    title: "Terms of Service | Think to Type",
    description:
      "Terms covering fair-play leaderboard submissions, acceptable use, optional accounts, and service disclaimers for Think to Type.",
    path: "/terms",
  });

  return (
    <LegalShell title="Terms of Service" updated="2026-12-21">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Use of Think to Type</h2>
        <p>
          Think to Type is provided free of charge for personal and educational typing practice. Core practice, lessons, stories, guides, and games are open to visitors without registration.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Fair play and leaderboards</h2>
        <p>
          Verified leaderboard entries are validated against server-issued typing challenges. Automated scripts, bots, replay tools, and attempts to manipulate scores, API endpoints, or rate limits are prohibited and may result in score removal or account suspension.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Accounts and usernames</h2>
        <p>
          Public usernames must not impersonate others or contain abusive or unlawful text. You may sign out at any time or request account removal through our <Link to="/contact" className="text-[#FF6B2B] underline">Contact page</Link>.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Open-source license and disclaimer</h2>
        <p>
          The Think to Type codebase is available under the MIT License. The hosted website is provided on an &ldquo;as is&rdquo; basis without warranties regarding uninterrupted availability or accuracy for external employment certifications.
        </p>
      </section>
    </LegalShell>
  );
}

export function AboutPage() {
  usePageMeta({
    title: "About Think to Type | Free Touch-Typing Platform",
    description:
      "Learn how Think to Type combines structured touch-typing lessons, distraction-free WPM tests, code drills, and typing arcade games.",
    path: "/about",
  });

  return (
    <LegalShell title="About Think to Type">
      <section className="space-y-3">
        <p>
          Think to Type is an open-source touch-typing platform built to help students, writers, and software developers build real speed and lasting accuracy without paywalls or mandatory sign-ups.
        </p>
        <p>
          Every core mode works immediately in the browser on desktop, tablet, and mobile: timed WPM tests, fixed word-count sprints, curated quotes, calm zen mode, JavaScript/Python/HTML syntax drills, guided home-row lessons with an on-screen visual keyboard, interactive stories, and five arcade mini-games.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">How scores stay fair</h2>
        <p>
          Guest typing runs store personal bests, daily streaks, and history locally inside your browser. Signed-in users who claim a username run server-issued timed challenges whose net WPM, accuracy, and duration are recomputed on the server before appearing on the leaderboard.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Explore the platform</h2>
        <ul className="list-disc list-inside space-y-1.5">
          <li><Link to="/practice" className="text-[#FF6B2B] underline">Typing Practice Dashboard</Link></li>
          <li><Link to="/learn" className="text-[#FF6B2B] underline">Guided Touch-Typing Academy</Link></li>
          <li><Link to="/guides" className="text-[#FF6B2B] underline">Typing Guides and Tutorials</Link></li>
          <li><Link to="/games" className="text-[#FF6B2B] underline">Typing Arcade Mini-Games</Link></li>
        </ul>
      </section>
    </LegalShell>
  );
}

export function ContactPage() {
  usePageMeta({
    title: "Contact Think to Type | Feedback, Bugs, and Security",
    description:
      "Report bugs, suggest typing lessons or games, ask privacy questions, or report security issues to the Think to Type maintainers.",
    path: "/contact",
  });

  return (
    <LegalShell title="Contact">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Bug reports and feature requests</h2>
        <p>
          Think to Type is developed openly on GitHub. For bugs, lesson corrections, new typing guides, or account-deletion questions, open an issue in the repository:
        </p>
        <p>
          <a
            href="https://github.com/thinktotype/think-to-type/issues"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FF6B2B] font-mono text-sm underline break-all"
          >
            https://github.com/thinktotype/think-to-type/issues
          </a>
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Security reports</h2>
        <p>
          Please do not post potential security vulnerabilities in public issues. Use the private disclosure guidance in the repository&rsquo;s <code>SECURITY.md</code> file:
        </p>
        <p>
          <a
            href="https://github.com/thinktotype/think-to-type/security"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FF6B2B] font-mono text-sm underline break-all"
          >
            https://github.com/thinktotype/think-to-type/security
          </a>
        </p>
      </section>
    </LegalShell>
  );
}
