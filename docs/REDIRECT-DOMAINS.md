# Redirect Domains & Alias Inventory

Canonical destination: **`https://thinktotype.pages.dev`**

All alias domains below host **no application code, no archive pages, no interstitials, and no ads**. Every path and query parameter returns a single-hop permanent **`301`** redirect to the matching path on `https://thinktotype.pages.dev`.

---

## Cloudflare Pages Inventory (`5 / 100` projects used, `95` slots remaining)

| Project Name | URL | Role | Redirect Target | Verified Live (`2026-12-24`) |
| --- | --- | --- | --- | --- |
| `thinktotype` | `https://thinktotype.pages.dev` | **Primary app** | Canonical (no redirect) | `200 OK` |
| `think-to-type` | `https://think-to-type.pages.dev` | Redirector | `https://thinktotype.pages.dev/:splat` | `301` (`/`, `/practice?t=30`, `/v1`) |
| `think2type` | `https://think2type.pages.dev` | Redirector | `https://thinktotype.pages.dev/:splat` | `301` (`/`, `/practice?t=30`, `/v1`) |
| `readandtype` | `https://readandtype.pages.dev` | Redirector | `https://thinktotype.pages.dev/:splat` | `301` (`/`, `/practice?t=30`, `/v1`) |
| `read-and-type` | `https://read-and-type.pages.dev` | Redirector | `https://thinktotype.pages.dev/:splat` | `301` (`/`, `/practice?t=30`, `/v1`) |

All Cloudflare Pages redirectors are managed by `scripts/deploy-redirects.mjs` (`npm run deploy:redirects`) using `node scripts/build-redirector.mjs --out .cf-redirect --target https://thinktotype.pages.dev --cloudflare`.

---

## External Platform Redirectors (`3` total)

| Platform | URL | Integration State | Redirect Rule | Verified Live (`2026-12-24`) |
| --- | --- | --- | --- | --- |
| Vercel | `https://thinktotype.vercel.app` | Git disconnected; manual `workflow_dispatch` only | `301` `/:path*` → `https://thinktotype.pages.dev/:path*` | `301` (`/`, `/practice?t=30`, `/v1`) |
| Netlify | `https://thinktotype.netlify.app` | Unlinked from Git (pending one-time `.netlify-redirect` Drop after credits reset) | `301` `/*` → `https://thinktotype.pages.dev/:splat` | `301` (`/`, `/practice?t=30`, `/v1`) |
| Netlify | `https://think-to-type.netlify.app` | Unlinked from Git (pending one-time `.netlify-redirect` Drop after credits reset) | `301` `/*` → `https://thinktotype.pages.dev/:splat` | `301` (`/`, `/practice?t=30`, `/v1`) |

---

## Available Clean `*.pages.dev` Candidates (Unclaimed, Checked `2026-12-24`)

DNS returned `NXDOMAIN` (no active deployment; final availability is confirmed at project creation):

- `typemind.pages.dev`
- `touchtyping.pages.dev`
- `fasttyping.pages.dev`
- `thinkandtype.pages.dev`
- `typedrill.pages.dev`
- `typepace.pages.dev`
- `typecore.pages.dev`
- `typearena.pages.dev`
- `typesharp.pages.dev`
- `keygrid.pages.dev`

## Policy & Maintenance Notes

- Keep extra `*.pages.dev` aliases limited to clean brand/typo-guard names useful for human sharing. Empty redirector subdomains do not independently improve Google Search rankings or Google AdSense approval.
- Never serve HTML landing pages, doorway copy, ads, or confirmation interstitials on alias domains.
- If migrating to a custom root domain later, update every alias target to point directly to the custom domain in **one hop** (avoid redirect chains).
