import fs from "node:fs";
import path from "node:path";

const DEFAULT_DESTINATION = "https://thinktotype.pages.dev";

function getArg(flag, fallback) {
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index + 1]) {
    return process.argv[index + 1];
  }
  return fallback;
}

function resolveTargetOrigin() {
  const raw =
    getArg("--target", undefined) ||
    process.env.VITE_LIVE_SITE_URL ||
    process.env.LIVE_SITE_URL ||
    DEFAULT_DESTINATION;
  try {
    const url = new URL(raw.trim());
    if (
      url.protocol !== "https:" ||
      url.hostname.endsWith(".example") ||
      url.hostname.endsWith(".vercel.app") ||
      url.hostname.endsWith(".netlify.app")
    ) {
      return DEFAULT_DESTINATION;
    }
    return url.origin;
  } catch {
    return DEFAULT_DESTINATION;
  }
}

const outDir = path.resolve(process.cwd(), getArg("--out", ".redirect-dist"));
const isCloudflare = process.argv.includes("--cloudflare");
const targetOrigin = resolveTargetOrigin();

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

if (isCloudflare) {
  // Omitting index.html ensures Cloudflare Pages edge _redirects intercepts `/` as well as deep paths at zero latency.
  fs.writeFileSync(
    path.join(outDir, "_redirects"),
    `/* ${targetOrigin}/:splat 301\n`,
    "utf8",
  );
  console.log(`Built Cloudflare edge redirector at ${path.relative(process.cwd(), outDir)} -> ${targetOrigin}`);
  process.exit(0);
}

const redirectJs = `(() => {
  var target = ${JSON.stringify(targetOrigin)};
  var dest = target + window.location.pathname + window.location.search + window.location.hash;
  window.location.replace(dest);
})();
`;

const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Think to Type — Redirecting</title>
    <meta http-equiv="refresh" content="0;url=${targetOrigin}" />
    <script>${redirectJs.trim()}</script>
  </head>
  <body style="margin:0;background:#171510;color:#F6EDD6;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;">
    <div style="text-align:center;max-width:420px;">
      <p style="font-size:15px;opacity:.85;margin-bottom:16px;">Redirecting to Think to Type...</p>
      <a href="${targetOrigin}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#FF6B2B;color:#171510;font-weight:700;text-decoration:none;font-size:14px;">Continue Now</a>
    </div>
  </body>
</html>
`;

fs.writeFileSync(path.join(outDir, "index.html"), indexHtml, "utf8");

if (path.basename(outDir).includes("netlify")) {
  fs.writeFileSync(
    path.join(outDir, "_redirects"),
    `/* ${targetOrigin}/:splat 301!\n`,
    "utf8",
  );
}

console.log(`Built redirect-only output at ${path.relative(process.cwd(), outDir)} -> ${targetOrigin}`);
