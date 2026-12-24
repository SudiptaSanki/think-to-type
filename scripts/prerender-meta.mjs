#!/usr/bin/env node
/**
 * Build-time static route shell & SEO generator for Think to Type v2.
 *
 * Emits per-route `dist/<route>/index.html` files (0 Worker invocations on Cloudflare Pages),
 * `dist/sitemap.xml`, and `dist/404.html` (true HTTP 404 for unmatched URLs).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const SITE_ORIGIN = (process.env.SITE_ORIGIN || "https://thinktotype.pages.dev").replace(/\/+$/, "");
const TODAY = new Date().toISOString().slice(0, 10);

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function extractEntries(filePath, pattern) {
  const source = fs.readFileSync(path.join(ROOT, filePath), "utf8");
  const items = [];
  for (const match of source.matchAll(pattern)) {
    items.push(match.groups);
  }
  return items;
}

const lessons = extractEntries(
  "src/content/lessons.ts",
  /slug:\s*"(?<slug>[a-z0-9-]+)"[\s\S]{0,160}?title:\s*"(?<title>[^"]+)"[\s\S]{0,360}?desc:\s*"(?<desc>[^"]+)"/g,
);
const stories = extractEntries(
  "src/content/stories.ts",
  /slug:\s*"(?<slug>[a-z0-9-]+)"[\s\S]{0,160}?title:\s*"(?<title>[^"]+)"[\s\S]{0,360}?desc:\s*"(?<desc>[^"]+)"/g,
);
const games = extractEntries(
  "src/modules/arcade/registry.ts",
  /slug:\s*"(?<slug>[a-z0-9-]+)"[\s\S]{0,120}?title:\s*"(?<title>[^"]+)"[\s\S]{0,280}?desc:\s*"(?<desc>[^"]+)"/g,
);
const guides = extractEntries(
  "src/content/guides.ts",
  /slug:\s*"(?<slug>[a-z0-9-]+)"[\s\S]{0,120}?title:\s*"(?<title>[^"]+)"[\s\S]{0,220}?summary:\s*"(?<desc>[^"]+)"/g,
);

const staticRoutes = [
  {
    path: "/",
    title: "Think to Type | Free Typing Speed Test, Academy & Arcade",
    description:
      "Measure WPM and accuracy with distraction-free typing tests, guided touch-typing lessons, code drills, and five typing arcade games. Free with no sign-up required.",
    heading: "Think to Type",
    body: "Practice touch typing with timed WPM tests, fixed word-count sprints, code snippet drills, structured home-row lessons, practical typing guides, and five typing arcade games.",
    schemaType: "WebApplication",
  },
  {
    path: "/practice",
    title: "Typing Practice & WPM Speed Test | Think to Type",
    description:
      "Free online typing speed test with timed, word-count, quote, and zen modes across English, JavaScript, Python, and HTML.",
    heading: "Typing Practice",
    body: "Run timed (15s, 30s, 60s, 120s, custom), word-count, quote, or zen typing speed tests with real-time net WPM, raw speed, accuracy, and consistency tracking.",
    schemaType: "WebApplication",
  },
  {
    path: "/learn",
    title: "Touch Typing Academy & Lessons | Think to Type",
    description:
      "Learn touch typing step by step from home-row anchors (F and J) through top row, bottom row, numbers, interactive stories, and developer syntax.",
    heading: "Typing Academy",
    body: "Progressive touch-typing lessons with on-screen finger guides, interactive story chapters, and developer code drills.",
    schemaType: "Course",
  },
  {
    path: "/games",
    title: "Typing Arcade Mini-Games | Think to Type",
    description:
      "Play five free typing games designed to build reflex speed, pacing, accuracy, vocabulary, and number-row fluency.",
    heading: "Typing Arcade",
    body: "Play Typing Ninja, Word Race, Asteroid Defense, Word Puzzle, and Number Matrix directly in your browser without registration.",
    schemaType: "CollectionPage",
  },
  {
    path: "/guides",
    title: "Typing Guides and Speed Improvement Tutorials | Think to Type",
    description:
      "Practical guides on how WPM and accuracy work, touch-typing posture, finger zones, programmer typing drills, and breaking speed plateaus.",
    heading: "Typing Guides",
    body: "Original educational tutorials explaining typing metrics, ergonomics, coding practice, and steady speed improvement.",
    schemaType: "CollectionPage",
  },
  {
    path: "/leaderboard",
    title: "Typing Leaderboard | Think to Type",
    description:
      "Compare verified WPM and accuracy standings across English, JavaScript, Python, and HTML typing modes.",
    heading: "Typing Leaderboard",
    body: "Verified top scores submitted from server-issued timed typing challenges across difficulty and programming language modes.",
    schemaType: "WebPage",
  },
  {
    path: "/about",
    title: "About Think to Type | Free Touch-Typing Platform",
    description:
      "Learn how Think to Type combines structured touch-typing lessons, distraction-free WPM tests, code drills, and typing arcade games.",
    heading: "About Think to Type",
    body: "Open-source touch-typing platform offering free speed tests, academy lessons, guides, and games with optional accounts.",
    schemaType: "AboutPage",
  },
  {
    path: "/privacy",
    title: "Privacy Policy | Think to Type",
    description:
      "How Think to Type handles optional accounts, local browser storage, bot protection, and privacy-conscious aggregate analytics.",
    heading: "Privacy Policy",
    body: "Details on anonymous guest use, optional OAuth sign-in data, Turnstile bot protection, and zero-PII daily aggregate analytics.",
    schemaType: "WebPage",
  },
  {
    path: "/terms",
    title: "Terms of Service | Think to Type",
    description:
      "Terms covering fair-play leaderboard submissions, acceptable use, optional accounts, and service disclaimers for Think to Type.",
    heading: "Terms of Service",
    body: "Acceptable use rules, fair-play verified leaderboard requirements, and MIT open-source license disclaimers.",
    schemaType: "WebPage",
  },
  {
    path: "/contact",
    title: "Contact Think to Type | Feedback, Bugs, and Security",
    description:
      "Report bugs, suggest typing lessons or games, ask privacy questions, or report security issues to the Think to Type maintainers.",
    heading: "Contact",
    body: "Public issue tracker and private security disclosure links for Think to Type.",
    schemaType: "ContactPage",
  },
];

const indexableRoutes = [
  ...staticRoutes,
  ...lessons.map((l) => ({
    path: `/learn/${l.slug}`,
    title: `${l.title} Touch Typing Lesson | Think to Type`,
    description: l.desc,
    heading: l.title,
    body: l.desc,
    schemaType: "LearningResource",
  })),
  ...stories.map((s) => ({
    path: `/learn/${s.slug}`,
    title: `${s.title} Typing Story | Think to Type`,
    description: s.desc,
    heading: s.title,
    body: s.desc,
    schemaType: "LearningResource",
  })),
  ...games.map((g) => ({
    path: `/games/${g.slug}`,
    title: `${g.title} Free Typing Game | Think to Type`,
    description: g.desc,
    heading: g.title,
    body: g.desc,
    schemaType: "VideoGame",
  })),
  ...guides.map((g) => ({
    path: `/guides/${g.slug}`,
    title: `${g.title} | Think to Type`,
    description: g.desc,
    heading: g.title,
    body: g.desc,
    schemaType: "Article",
  })),
];

const noindexRoutes = [
  {
    path: "/results",
    title: "Test Results | Think to Type",
    description: "Review your net WPM, raw speed, accuracy, consistency, and missed-key breakdown.",
    heading: "Test Results",
    body: "Completed typing test summary and velocity chart.",
    robots: "noindex, follow",
  },
  {
    path: "/profile",
    title: "Profile | Think to Type",
    description: "Manage your optional Think to Type username, connected sign-in providers, and saved scores.",
    heading: "Profile",
    body: "Optional account settings and saved typing score history.",
    robots: "noindex, follow",
  },
  {
    path: "/login",
    title: "Sign In | Think to Type",
    description: "Optional sign-in with Google or GitHub to claim a username and save verified leaderboard scores.",
    heading: "Sign In",
    body: "Optional sign-in with Google or GitHub.",
    robots: "noindex, follow",
  },
];

const template = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
const beaconToken = (process.env.VITE_CF_BEACON_TOKEN || "").trim();
const validBeaconTag = /^[a-z0-9]{16,64}$/i.test(beaconToken)
  ? `\n    <script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${beaconToken}"}'></script>`
  : "";

function buildHeadTags(route, robots) {
  const canonical = `${SITE_ORIGIN}${route.path}`;
  const ogImage = `${SITE_ORIGIN}/og-cover.png`;
  const lines = [
    `<title>${escapeHtml(route.title)}</title>`,
    `    <meta name="description" content="${escapeHtml(route.description)}" />`,
    `    <meta name="robots" content="${robots}" />`,
    `    <link rel="canonical" href="${canonical}" />`,
    `    <meta property="og:type" content="${route.schemaType === "Article" ? "article" : "website"}" />`,
    `    <meta property="og:site_name" content="Think to Type" />`,
    `    <meta property="og:title" content="${escapeHtml(route.title)}" />`,
    `    <meta property="og:description" content="${escapeHtml(route.description)}" />`,
    `    <meta property="og:url" content="${canonical}" />`,
    `    <meta property="og:image" content="${ogImage}" />`,
    `    <meta name="twitter:card" content="summary_large_image" />`,
    `    <meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
    `    <meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
    `    <meta name="twitter:image" content="${ogImage}" />`,
  ];

  if (route.schemaType) {
    const ld = {
      "@context": "https://schema.org",
      "@type": route.schemaType,
      name: route.title.split(" | ")[0],
      description: route.description,
      url: canonical,
      ...(route.schemaType === "WebApplication"
        ? { applicationCategory: "EducationalApplication", operatingSystem: "Any", isAccessibleForFree: true }
        : {}),
      ...(route.schemaType === "VideoGame"
        ? { genre: "Educational", playMode: "SinglePlayer", applicationCategory: "Game", isAccessibleForFree: true }
        : {}),
    };
    lines.push(`    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`);
  }

  return lines.join("\n") + validBeaconTag;
}

function renderHtml(route, robots = "index, follow") {
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>\s*<meta\s+name="description"[\s\S]*?\/>/, buildHeadTags(route, robots));
  const fallbackMarkup = [
    `<div id="root">`,
    `      <main style="max-width:720px;margin:48px auto;padding:0 24px;font-family:system-ui,sans-serif">`,
    `        <h1>${escapeHtml(route.heading)}</h1>`,
    `        <p>${escapeHtml(route.body)}</p>`,
    `        <nav><a href="/practice">Practice</a> | <a href="/learn">Academy</a> | <a href="/games">Games</a> | <a href="/guides">Guides</a> | <a href="/about">About</a></nav>`,
    `      </main>`,
    `    </div>`,
  ].join("\n");
  // Keep CSP style-src 'self' strict: avoid inline style attribute inside pre-rendered HTML.
  const cleanFallback = fallbackMarkup.replace(/ style="[^"]*"/, "");
  html = html.replace(`<div id="root"></div>`, cleanFallback);
  return html;
}

const uniquePaths = new Set();
for (const route of indexableRoutes) {
  if (uniquePaths.has(route.path)) continue;
  uniquePaths.add(route.path);
  const outFile = route.path === "/"
    ? path.join(DIST, "index.html")
    : path.join(DIST, route.path.replace(/^\/+/, ""), "index.html");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, renderHtml(route, "index, follow"));
}

for (const route of noindexRoutes) {
  const outFile = path.join(DIST, route.path.replace(/^\/+/, ""), "index.html");
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, renderHtml(route, route.robots));
}

// True 404.html disables Cloudflare Pages global SPA 200 fallback for unmatched URLs.
const notFoundHtml = renderHtml(
  {
    path: "/404",
    title: "Page Not Found | Think to Type",
    description: "The requested Think to Type page could not be found.",
    heading: "404: Page not found",
    body: "The page you requested does not exist. Return to Think to Type practice, lessons, or arcade games.",
    schemaType: null,
  },
  "noindex, nofollow",
);
fs.writeFileSync(path.join(DIST, "404.html"), notFoundHtml);

const sitemapUrls = [...uniquePaths]
  .map((routePath) => {
    const priority = routePath === "/" ? "1.0" : routePath === "/practice" || routePath === "/learn" ? "0.9" : "0.7";
    return `  <url>\n    <loc>${SITE_ORIGIN}${routePath}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  })
  .join("\n");

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
fs.writeFileSync(path.join(DIST, "sitemap.xml"), sitemapXml);

console.log(
  `Prerendered ${uniquePaths.size} indexable routes, ${noindexRoutes.length} noindex shells, 404.html, and sitemap.xml (${lessons.length} lessons, ${stories.length} stories, ${games.length} games, ${guides.length} guides).`,
);
