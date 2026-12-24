# Security and launch review

Reviewed: 2026-09-29

> **Status (2026-11-13):** Historical review, partially superseded by P0. Firebase/Supabase remnants were removed (the obsolete `legacy/` folder was archived outside the repository), the stale `wrangler.toml` was removed, and Next.js was upgraded to 16.4.6. Current operations are in `docs/CLOUDFLARE.md`; remaining security work is tracked in `docs/MIGRATION-LOG.md`.

This is a source/configuration review of the checked-in project. It is not a live penetration test, a Cloudflare account review, or proof that the production deployment uses these files.

## Findings

### Launch blocker: runtime and database did not match the Cloudflare configuration — addressed in P0

The stale `wrangler.toml` pointed Pages at `.vercel/output/static` and carried a placeholder D1 database ID. It has been removed. Local, staging, and production Worker configs now target `.open-next/worker.js` and `.open-next/assets`, with separate D1 databases and a preflight that rejects placeholders and missing build artifacts. The application retains server route handlers, Prisma, and the D1 driver adapter. The remaining launch requirement is to prove the pipeline in a real staging deployment: apply migrations, verify OAuth callbacks, score writes, profile reads, and rollback. See `docs/CLOUDFLARE.md`.

### High: login UI provided a fake bot check and did not start authentication — fixed in source

The login screen used Cloudflare's public test Turnstile key, accepted a client-only token, and had empty click handlers. That UI neither verified a challenge server-side nor performed OAuth sign-in. It has been replaced with working Auth.js OAuth sign-in buttons. The app uses Google, GitHub, and Discord providers; it does not have password login, so it does not collect provider passwords. Provider OAuth tokens can still be stored in the `Account` table and must be protected with the database.

**Deployment action:** configure the real provider client IDs/secrets and `AUTH_SECRET` as encrypted server-side Cloudflare secrets, set the production host/base URL as required by the selected adapter, and register only the exact production callback URLs at each provider. Do not expose these as `NEXT_PUBLIC_*` variables. If any real secret was ever committed or copied into a public asset, rotate it; this review did not inspect secret values or Git history.

### High: score API trusted client claims — mitigated, not eliminated

The original score endpoint stored arbitrary WPM, accuracy, and game-mode values and could award badges from those claims. A user can still forge a plausible score because the server receives only a final result, not a verifiable typing trace. The endpoint now bounds values, validates known modes and missed-key data, checks same-origin JSON writes, and applies a five-second per-account cooldown. The public leaderboard query is capped at 1,000 rows.

**Remaining action:** treat scores and badges as self-reported until scoring is validated from signed server-issued test challenges. Add Cloudflare WAF rate limits for `POST /api/scores`, `POST /api/user/username`, and authentication endpoints. The cooldown is not a distributed or IP-based rate limiter and cannot stop account farms or requests spread across IPs. Cloudflare documents WAF rate limiting for abuse control in its [rate-limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/).

### Medium: custom account mutation lacked explicit origin/content checks — fixed in source

The username endpoint now rejects cross-origin requests when an Origin is present, requires JSON, normalizes names to lowercase, and only accepts 3–20 ASCII letters, digits, or underscores. Score writes use the same origin/content checks. Keep Auth.js's built-in CSRF protections enabled; do not bypass its route handlers.

### Medium: browser security headers were absent — partially fixed in source

The Next config now sets `nosniff`, frame denial, a restrictive referrer policy, a permissions policy, and production-only HSTS. A Content Security Policy is not added because Next.js hydration and the authentication flow need a nonce-aware policy and production validation; add that after choosing the actual Cloudflare adapter. These headers only apply if this Next.js config is used by the deployed build.

### Medium: old Firebase config granted wildcard CORS — removed in P0

The obsolete `legacy/` static site (including `firebase.json` with `Access-Control-Allow-Origin: *`) was archived outside the repository on 2026-11-13 and is retained only in Git history. No Firebase configuration, SDK, hosting artifact, environment variable, or dependency remains in the project. If the old `think-and-type` Firebase project still exists, decommission it separately in the Firebase console; this repository cannot do that. CORS is not authentication and does not protect server endpoints by itself.

### Informational: course progress is local to one browser

Lesson completion uses localStorage. The UI previously implied that login synced curriculum mastery globally; that storage/API path does not exist. The UI now accurately says progress is saved on this device and validates the stored value before using it. Account-wide progress would need a user-owned API and durable database table.

## Course path now in the site

The Foundations path is ordered as posture and F/J anchors → index taps → middle/ring keys → pinkies → G/H → full home row → paired upper-row reaches → upper-row review → paired lower-row reaches → lower-row review → number row. Each new key pair has its own finger cue and a drill before mixed review. The runner shows the course and drill position. Freeform practice and specialist tracks remain available.

## Go-live checklist

1. **Resolve hosting and persistence first.** Replace the placeholder D1 ID and static Pages output with a verified full-stack Cloudflare deployment path. Run an actual staging deployment and confirm OAuth callbacks, profile reads, score writes, and restart-safe persistence.
2. **Set production secrets.** Store `AUTH_SECRET` and provider credentials as Cloudflare encrypted secrets. Keep provider scopes minimal, callback URLs exact, and secrets out of browser bundles, logs, commits, and publishable assets.
3. **Protect endpoints at the edge.** Configure Cloudflare WAF managed rules and rate limits for sign-in/callback and mutation paths. Start with conservative thresholds, monitor false positives, and review after launch.
4. **Protect and operate the database.** Restrict database credentials/bindings to the Worker, enable backups/restore, document retention, and test a restore. Remember that Auth.js's Prisma adapter stores OAuth access/refresh token fields in `Account` when providers return them.
5. **Verify the production domain.** Enforce HTTPS, configure exact OAuth callback URLs, confirm HSTS appears only on the HTTPS production host, and inspect deployed response headers.
6. **Run a launch review.** Check deployed dependencies for advisories, verify provider sign-in/out and session cookies, confirm profile isolation between two accounts, test invalid/oversized API payloads and rate limits, and review Cloudflare logs for unexpected errors without logging tokens or request bodies.

## Changes made in this review

- Replaced the fake login gate with functional Auth.js provider sign-in buttons.
- Added server-side bounds and allowlists for score data, defensive missed-key validation, same-origin JSON checks, and a per-account cooldown.
- Normalized and constrained public usernames.
- Added baseline security response headers and capped leaderboard source rows.
- Rebuilt and reordered the beginner course path, added finger instructions including G/H, corrected punctuation finger guidance for a standard US QWERTY keyboard, and clarified local-only progress.

No credential values were printed or copied into the findings; only local environment-variable names were checked. No external Cloudflare/Firebase settings were changed. No live attack testing was performed.
