# Think to Type (v2)

An open-source tactical touch-typing platform featuring structured finger-placement lessons, interactive stories, retro typing arcade mini-games, and real-time WPM velocity telemetry.

Live site: https://thinktotype.pages.dev/

## Features

- **Typing Practice & Live Telemetry (`/practice`, `/results`)**
  - Configurable timers (`15s`, `30s`, `60s`, `120s`, or custom), punctuation/number toggles, and programming snippet modes (**English**, **JavaScript**, **Python**, **HTML**).
  - Second-by-second interactive SVG velocity chart tracking **Net WPM**, **Raw Speed**, **Burst**, and **Errors**.
- **Guided Typing Academy & Stories (`/learn`)**
  - Progressive touch-typing curriculum from home-row anchors (`F` & `J`) through upper/bottom rows, number row, N-grams, and developer syntax.
  - Real-time on-screen mechanical keyboard highlighting target keys, plus interactive story chapters and a visual progress tracker.
- **Retro Typing Arcade (`/games`)**
  - Five playable mini-games with synthesized Web Audio FX: **Typing Ninja**, **Word Race**, **Asteroid Defense**, **Word Puzzle**, and **Number Matrix**.
- **Operative Profile & Leaderboard (`/profile`, `/leaderboard`)**
  - OAuth login (Google & GitHub) with Turnstile bot protection, claimable public usernames, verified leaderboard standings, achievement badges, and a key-error heatmap.

## Tech Stack

- **Frontend:** React 19, Vite 6, React Router v7, TypeScript
- **Styling & Animation:** Tailwind CSS v4, Framer Motion, Lucide Icons, self-hosted Space Grotesk & IBM Plex Mono fonts
- **Backend & Database:** Lightweight REST API handlers backed by SQL migrations (`migrations/`)
- **Testing & Quality:** Vitest, ESLint, TypeScript (`tsc --noEmit`)

## Project Structure

```text
functions/             # Serverless API & request-guard entry points
migrations/            # SQL database schema migrations
public/                # Static headers, route rules, and icons
src/
├── components/        # Shared UI components (Navbar, Footer, Profile, Login, Turnstile)
├── content/           # Lessons, interactive stories, and word/code snippet packs
├── context/           # Client authentication & session state provider
├── lib/               # Lightweight SQL store, auth, security, typing engine, and sound utilities
├── modules/arcade/    # Playable arcade mini-games and game registry
└── pages/             # Client views routed by React Router
tests/                 # Unit, routing, and security tests
```

## Local Development

```bash
npm install
cp .dev.vars.example .dev.vars   # PowerShell: Copy-Item .dev.vars.example .dev.vars
npm run dev
```

Open `http://localhost:3000` in your browser. All typing practice, lessons, stories, and arcade mini-games run locally without external OAuth credentials.

For local database testing across API routes, apply local migrations and run the full-stack dev runner:

```bash
npm run d1:apply:local
npm run build
npm run dev:pages
```

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Versioning

- **v2 (`main`, tag `v2.0.0`):** Fast static React + Vite SPA paired with thin serverless API endpoints and direct SQL persistence. Primary repository: `thinktotype/think-to-type` (`SudiptaSanki/think-to-type` stays live as an auto-synced mirror for the Vercel redirector; never edited directly).
- **v1 (`v1-nextjs`, tag `v1.0.0`):** Archived Next.js 16 edition preserved in Git history for reference.

## Contributing & Security

- Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines and workflow.
- To report a security vulnerability privately, see [SECURITY.md](SECURITY.md).
- Licensed under the [MIT License](LICENSE).
