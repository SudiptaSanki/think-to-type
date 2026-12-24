# Cloudflare Worker and D1 staging proof of concept

> **Status (2026-11-13):** Historical POC notes. Current operations are documented in [`docs/CLOUDFLARE.md`](docs/CLOUDFLARE.md). The stale root `wrangler.toml` has been removed; local configuration is `wrangler.dev.jsonc`, and staging/production use gitignored configs created from the committed `.example` templates. Auth.js remains in place for P0 and is replaced by the Cloudflare-native implementation in P1.

## Chosen deployment path

This proof of concept keeps the application on Next.js and adapts it to a full-stack Cloudflare Worker with `@opennextjs/cloudflare`. It runs the Next.js App Router on the Worker and retains server rendering, route handlers, Auth.js, cookies, and static assets.

Cloudflare currently recommends vinext as its default Next.js path. vinext is a beta reimplementation of the Next.js API surface. This project needs to keep the existing Next.js runtime/API intact during the architecture check, so this proof uses OpenNext, whose Cloudflare adapter documents support for Next.js 16. No vinext migration is included.

## Database and local workflow

- Plain `npm run dev` and `npm run start` continue to use the existing SQLite `prisma/dev.db`.
- OpenNext Worker preview obtains the D1 binding from the request's Cloudflare runtime context and constructs `PrismaClient` with `PrismaD1`.
- `prisma/schema.prisma` remains SQLite-provider schema, which is also the Prisma provider for D1. The generated SQL migration is applied to the separate local D1 database under Wrangler's `.wrangler/state` directory.
- Prisma's D1 driver adapter is pinned to 5.22.0 to match the installed Prisma CLI/client. Driver adapters are still documented as Preview. Prisma Migrate does not directly manage D1 here; Prisma generates SQL from the schema and Wrangler applies it.
- `wrangler.dev.jsonc` is local-only. Its fake database ID selects Wrangler's local D1 emulation. Do not deploy it.
- `wrangler.staging.jsonc` is a template for a separately created remote staging database. The placeholder database ID intentionally prevents accidental deployment until a staging D1 resource exists. It has no custom domain or production bindings.

The application schema currently contains `User`, `Account`, `Session`, `VerificationToken`, `Score`, and `Achievement`. This phase adds no learning-progress models and does not import any data from SQLite.

## Existing Cloudflare configuration

The stale `wrangler.toml` has been removed. It pointed Pages at `.vercel/output/static` and carried a placeholder D1 ID, which did not match the full-stack Worker output used by OpenNext. `wrangler.dev.jsonc` is local-only; `wrangler.staging.jsonc` and `wrangler.production.jsonc` are gitignored real configs created from the committed `.example` templates. All Worker configs use `.open-next/worker.js`, `.open-next/assets`, a current compatibility date, and separate D1 names.

## Local commands

```powershell
# Generate the Prisma Client after schema changes
npx prisma generate

# Apply the checked-in schema SQL to the disposable local D1 instance
npm run d1:apply:local

# Existing SQLite-backed Next.js development
npm run dev
npm run test:local -- http://localhost:3000

# Run Next.js development with Wrangler's local workerd platform proxy and D1
npm run dev:cloudflare
# In another terminal
npm run test:worker -- http://localhost:3000

# Build and preview the packaged OpenNext Worker (Linux/WSL recommended)
npm run build:worker
npm run preview:worker
# Then, in another terminal
npm run test:worker
```

`dev:cloudflare` keeps Next's dev server but injects Wrangler's local workerd bindings. It verifies that App Router requests can see D1 and that Prisma/Auth.js use it; it does not replace the packaged-Worker preview commands above.

OpenNext's build completed the Next.js compile, type check, and route generation on this Windows host, but could not finish bundling because it creates a symlink for `@prisma/client` and Windows returned `EPERM`. OpenNext warns that Windows support is limited and recommends WSL. WSL is not installed on this machine. So far the actual `wrangler dev` packaged-Worker preview and a remote staging Worker have not been validated.

The diagnostic routes `/api/staging/d1-probe` and `/api/staging/auth-fixture` only work when their flags are set in `wrangler.dev.jsonc` and the request host is `localhost` or `127.0.0.1`. The fixture creates a disposable local user/session through the Auth.js Prisma adapter. They are disabled in the staging config.

## Remote staging, when enabled

Create a separately named D1 database first, copy `wrangler.staging.jsonc.example` to the gitignored `wrangler.staging.jsonc`, and replace `REPLACE_WITH_STAGING_D1_DATABASE_ID` with that staging ID. Apply only the checked-in migrations to that staging database after confirming its name and ID. Do not point the staging config at a production or existing database. Run `npm run preflight:staging` before deploying; it rejects placeholders, missing assets, and missing Worker secrets.

Set `AUTH_SECRET` as a Wrangler secret for the staging Worker. OAuth callback tests also require one staging provider pair:

- Google: `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`
- GitHub: `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`
- Discord: `AUTH_DISCORD_ID`, `AUTH_DISCORD_SECRET`

Register the callback URL for the chosen staging Worker with that provider, for example `https://<staging-worker>.workers.dev/api/auth/callback/google`. Do not use production OAuth credentials. `AUTH_TRUST_HOST` is public deployment configuration and is enabled in the staging config. Never put secrets in source files, `vars`, or client code.

No remote D1 database or Worker deployment was created during this phase. OAuth provider callbacks remain unvalidated until staging credentials and a callback URL are available.
