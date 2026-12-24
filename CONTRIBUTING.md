# Contributing to Think to Type

Welcome! **Think to Type** is an open-source tactical touch-typing platform featuring guided lessons, interactive stories, retro arcade mini-games, and real-time WPM velocity telemetry.

Everything lives in this single repository, organized into clean modules so writers, game developers, and core engineers can contribute smoothly:

| Directory | Purpose | Notes |
|---|---|---|
| `src/content/` | Stories (`stories.ts`), finger drills (`lessons.ts`), and practice word/code sets (`word-sets.ts`) | Validated by `tests/content.test.ts` |
| `src/modules/arcade/` | Playable typing mini-games (`games/*.tsx`), registry (`registry.ts`), and runner | Validated by `tests/arcade.test.ts` |
| `src/pages/` & `src/components/` | React Router pages, Practice engine, Results velocity chart, Profile & Leaderboard UI | Tested locally with Vite and Cloudflare Pages previews |
| `src/lib/` & `functions/api/` | Auth, sessions, rate limiting, scoring verification, and serverless API endpoints | Protected by `.github/CODEOWNERS` |

## Local Development

```bash
npm install
cp .dev.vars.example .dev.vars   # PowerShell: Copy-Item .dev.vars.example .dev.vars
npm run dev
```

Visit `http://localhost:3000`. All typing practice, curriculum lessons, stories, and arcade mini-games work locally without OAuth keys.

## Pull Request Previews

Test UI, story, and mini-game changes locally with `npm run dev` (or `npm run build` + `npm run dev:pages` for full-stack API/D1 testing). Non-production preview branches automatically stay out of search indexing (`noindex, nofollow`).

## Verification Checklist Before Opening a PR

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

- Never commit secrets (`.env*`, `.dev.vars`, `wrangler.staging.jsonc`, `wrangler.production.jsonc`, or `*.db` files).
- Do not weaken server-side validation, rate limiting, origin checks, or CSP rules.

## Branching Workflow

- **`main`**: Protected production branch (PR + passing CI + maintainer approval required; production deploys require manual approval).
- **`staging`**: Integration branch for testing combined features before merging to `main`.
- **Feature branches**: `feat/<topic>`, `fix/<topic>`, `story/<slug>`, `game/<slug>`.
