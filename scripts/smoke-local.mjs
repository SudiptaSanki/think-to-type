const baseUrl = process.argv[2] ?? "http://localhost:8788";
const pages = [
  "/",
  "/practice",
  "/learn",
  "/learn/home-row-anchors",
  "/games",
  "/games/typing-ninja",
  "/games/word-race",
  "/games/asteroid-defense",
  "/games/word-puzzle",
  "/games/number-game",
  "/profile",
  "/leaderboard",
  "/login",
  "/guides",
  "/guides/how-wpm-accuracy-consistency-work",
  "/privacy",
  "/terms",
  "/about",
  "/contact",
];

for (const path of pages) {
  const response = await fetch(new URL(path, baseUrl));
  if (!response.ok) throw new Error(`${path} returned ${response.status}`);
  const body = await response.text();
  // Prerendered shells contain fallback markup inside #root (see
  // scripts/prerender-meta.mjs); assert the mount point, not an empty div.
  if (!body.includes('<div id="root">')) {
    throw new Error(`${path} did not serve the prerendered React shell.`);
  }
  console.log(`PASS ${path}`);
}

for (const path of [
  "/.git/config",
  "/git/config",
  "/.env.local",
  "/admin/login",
  "/api/admin/users",
  "/wp-admin/install.php",
  "/phpmyadmin/index.php",
  "/wrangler.production.jsonc",
]) {
  const response = await fetch(new URL(path, baseUrl), { redirect: "manual" });
  const body = await response.text();
  if (response.status !== 404 || body !== "Not Found") {
    throw new Error(`Sensitive probe path did not return generic 404 (${path}: ${response.status}).`);
  }
  if (!response.headers.get("cache-control")?.includes("no-store")) {
    throw new Error("Sensitive probe response was not marked no-store.");
  }
}
console.log("PASS sensitive probe paths return generic no-store 404s");

const home = await fetch(new URL("/", baseUrl));
const html = await home.text();
const scriptPath = html.match(/<script[^>]+src="([^"]*\/assets\/[^\"]+\.js)"/)?.[1];
if (!scriptPath) throw new Error("Home page did not reference a Vite client bundle.");
const script = await fetch(new URL(scriptPath, baseUrl));
if (!script.ok || !script.headers.get("content-type")?.includes("javascript")) {
  throw new Error(`Vite client bundle did not load (${script.status}).`);
}
console.log("PASS Vite client bundle is served");
