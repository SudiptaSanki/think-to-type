# Open-Source Setup & Release Guide (`think-to-type`)

This repository is set up as a **single flagship open-source project** (`think-to-type`) with **Cloudflare Pages + Pages Functions + D1** for production releases and local/preview testing.

---

## 1. GitHub Repository Settings (`thinktotype/think-to-type`)

- **Repository Name:** `think-to-type`
- **Visibility:** `Public`
- **Description:**
  > Open-source tactical touch-typing platform featuring guided finger-placement lessons, interactive stories, retro typing arcade mini-games, and real-time WPM velocity telemetry. Built with React, Vite & TypeScript.
- **Topics:** `typing`, `touch-typing`, `react`, `vite`, `typescript`, `tailwindcss`, `open-source`, `typing-game`, `wpm`, `keyboard`
- **Archive Branch / Legacy Tag:** `v1-nextjs` branch & tag `v1.0.0` preserve the earlier Next.js 16 codebase.

### Code Owners
Update `.github/CODEOWNERS` with your exact GitHub handle (e.g. `@your-username`) or create the `maintainers` team under the `thinktotype` GitHub Organization.

### Branch Protection (`main`)
Under **Settings -> Branches -> Add branch protection rule** for `main`:
1. Enable **Require a pull request before merging** (at least 1 approval).
2. Enable **Require review from Code Owners** so security/auth/API/DB/CI edits always require your sign-off.
3. Enable **Require status checks to pass before merging**: select `Typecheck, Lint, Test & Build` (`.github/workflows/ci.yml`).
4. Disable force pushes and branch deletions.

### Deployment Environments (`production`)
Under **Settings -> Environments** create:
1. **`production`**: add **Required reviewers** (yourself) so merging to `main` never deploys live until you click **Approve** in GitHub Actions.
*(Local/branch testing uses `wrangler.dev.jsonc` locally and Cloudflare Pages branch preview builds.)*

Required Environment variables/secrets (only needed once Cloudflare deploy automation is enabled):
- Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (plus Pages secrets pushed via `npx wrangler pages secret put <KEY> --project-name ...`)
- Variables (`production`): `CLOUDFLARE_DEPLOY_ENABLED=true`, `PRODUCTION_D1_DATABASE_ID`, `PRODUCTION_APP_ORIGIN`, `PRODUCTION_TURNSTILE_SITE_KEY`

---

## 2. Netlify Redirect Integration (`thinktotype/think-to-type`, branch `main`)

1. Connect **both** Netlify redirector sites (`think-to-type` and `thinktotype`) directly to **`thinktotype/think-to-type`** (`main`).
2. `netlify.toml` runs `node scripts/build-redirector.mjs --out .netlify-redirect` into `.netlify-redirect` and forces a `301` edge redirect (`/* -> https://thinktotype.pages.dev/:splat`).
3. Leave **Base directory**, **Package directory**, **Build command**, **Publish directory**, and **Functions directory** blank in Netlify UI, and remove `@netlify/plugin-nextjs` / Runtime (`NETLIFY_NEXT_PLUGIN_SKIP = "true"` is also set).
4. Leave Cloudflare/OAuth/D1 secrets unset on Netlify.

---

## 3. Vercel Redirector (Single-Repo via GitHub Actions)

All development, PRs, issues, CI checks, and redirect deployments run strictly from **`thinktotype/think-to-type`** (`main`). Both Vercel and Netlify are redirect-only and host no site or archive pages. Old versions (such as `v1.0.0` / `v1-nextjs`) are available from GitHub tags and branches only.
1. `.github/workflows/deploy-vercel-redirector.yml` deploys **only** a minimal redirect bundle (`vercel.json`, `scripts/build-redirector.mjs`) to Vercel via a pinned `vercel` CLI version whenever those files change on `main` (or via manual dispatch). `src/`, `functions/`, `package.json`, and secrets are never uploaded to Vercel.
2. Add repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` in **`thinktotype/think-to-type` -> Settings -> Secrets and variables -> Actions**.
3. Disconnect the old personal Git integration in the Vercel Project Settings so Vercel deploys strictly through `.github/workflows/deploy-vercel-redirector.yml`.
4. `vercel.json` issues an instant edge `301` redirect for `/` and every path including `/v1` (`/:path*` -> `https://thinktotype.pages.dev/:path*`).

---

## 4. Keeping Secrets & Security Patches Private in a Public Repo

- **Keys, OAuth secrets, D1 IDs, and runtime configs:** Never committed to Git (blocked by `.gitignore` and validated by `scripts/preflight.mjs`). Store exclusively in Cloudflare Pages Secrets and GitHub Actions Environment Secrets.
- **Drafting private security fixes before public release:** Enable **Private vulnerability reporting / Security Advisories** in `thinktotype/think-to-type` -> **Settings -> Code security** so fixes can be drafted in a temporary private fork before merging publicly.
- **Protecting sensitive directories:** Keep branch protection + `.github/CODEOWNERS` active so changes under `src/lib/auth/`, `src/lib/security/`, `src/lib/db/`, `functions/`, `migrations/`, and `.github/` always require maintainer approval.
