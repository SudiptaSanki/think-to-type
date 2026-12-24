const baseUrl = process.env.PAGES_BASE_URL ?? process.argv[2] ?? "http://localhost:8788";
const cookies = new Map();

function storeCookies(response) {
  const values = response.headers.getSetCookie?.() ?? [response.headers.get("set-cookie")];
  for (const value of values.filter(Boolean)) {
    const [pair, ...attributes] = value.split(";");
    const separator = pair.indexOf("=");
    if (separator < 1) continue;
    const name = pair.slice(0, separator).trim();
    const expired = attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute));
    if (expired) cookies.delete(name);
    else cookies.set(name, pair.slice(separator + 1).trim());
  }
}

function cookieHeader() {
  return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
}

async function request(path, init = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has("origin") && init.method && !["GET", "HEAD", "OPTIONS"].includes(init.method.toUpperCase())) {
    headers.set("origin", new URL(baseUrl).origin);
  }
  if (!headers.has("cf-connecting-ip")) {
    headers.set("cf-connecting-ip", "127.0.0.1");
  }
  if (cookies.size) headers.set("cookie", cookieHeader());
  const response = await fetch(new URL(path, baseUrl), { ...init, headers, redirect: "manual" });
  storeCookies(response);
  return response;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function form(fields) {
  return {
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  };
}

function sessionToken() {
  for (const [name, value] of cookies) {
    if (name === "ttt_session" || name === "__Host-ttt_session") return value;
  }
  return null;
}

const home = await request("/");
assert(home.ok, `Public page failed: ${home.status}`);
// Prerendered shells contain fallback markup inside #root (scripts/prerender-meta.mjs).
assert((await home.text()).includes('<div id="root">'), "Public page did not return the prerendered React shell.");
assert(
  (home.headers.get("strict-transport-security") ?? "").includes("max-age=31536000"),
  "HSTS header is missing.",
);
const reportOnly = home.headers.get("content-security-policy-report-only") ?? "";
assert(
  reportOnly.includes("default-src 'self'") && reportOnly.includes("challenges.cloudflare.com"),
  "CSP report-only header is missing required sources.",
);
assert(!home.headers.has("content-security-policy"), "Blocking CSP was enabled unexpectedly.");
console.log("PASS public Vite SPA page and CSP report-only header");

for (const probePath of ["/.env.local", "/.git/config", "/wp-admin/install.php", "/api/admin/users"]) {
  const blocked = await request(probePath);
  assert(blocked.status === 404 && (await blocked.text()) === "Not Found", `Sensitive path ${probePath} was not blocked`);
}
console.log("PASS sensitive probe paths return generic 404");

const probe = await request("/api/staging/d1-probe", { method: "POST" });
if (!probe.ok) throw new Error(`D1 CRUD probe failed: ${probe.status} ${await probe.text()}`);
const probeResult = await probe.json();
assert(
  probeResult.ok &&
    probeResult.userCount >= 0 &&
    probeResult.operations.includes("raw-upsert") &&
    probeResult.operations.includes("provider-user-unique-race"),
  "D1 probe route returned an invalid result.",
);
console.log("PASS Pages Functions D1 binding, CRUD, and atomic rate-limit upsert");

const anonymousSession = await request("/api/auth/session");
assert(anonymousSession.ok, `Session endpoint failed: ${anonymousSession.status}`);
const anonPayload = await anonymousSession.json();
assert(!anonPayload.user && Array.isArray(anonPayload.linkedProviders), "Anonymous session payload mismatch.");
console.log("PASS anonymous session endpoint");

const badStart = await request("/api/auth/start", {
  method: "POST",
  ...form({ provider: "discord" }),
});
assert(badStart.status === 303 && badStart.headers.get("location")?.includes("/login?error=invalid_request"), "Unknown provider did not fail closed.");

const googleStart = await request("/api/auth/start", {
  method: "POST",
  ...form({ provider: "google" }),
});
const googleLocation = googleStart.headers.get("location") ?? "";
const missingCredentials = googleLocation.includes("/login?error=unavailable");
let googleAuthorize = false;
if (googleStart.status === 303 && !missingCredentials) {
  try {
    const authorizeUrl = new URL(googleLocation, baseUrl);
    const redirectUri = authorizeUrl.searchParams.get("redirect_uri");
    googleAuthorize =
      authorizeUrl.protocol === "https:" &&
      authorizeUrl.hostname === "accounts.google.com" &&
      authorizeUrl.pathname === "/o/oauth2/v2/auth" &&
      Boolean(authorizeUrl.searchParams.get("client_id")) &&
      authorizeUrl.searchParams.get("response_type") === "code" &&
      authorizeUrl.searchParams.get("code_challenge_method") === "S256" &&
      Boolean(authorizeUrl.searchParams.get("state")) &&
      Boolean(authorizeUrl.searchParams.get("code_challenge")) &&
      Boolean(authorizeUrl.searchParams.get("nonce")) &&
      Boolean(redirectUri?.endsWith("/api/auth/google/callback"));
  } catch {
    googleAuthorize = false;
  }
}
assert(
  googleStart.status === 303 && (missingCredentials || googleAuthorize),
  "OAuth start neither failed closed nor produced a safe Google authorization redirect.",
);
console.log(
  googleAuthorize
    ? "PASS OAuth start produces a safe Google authorization redirect"
    : "PASS OAuth start fails closed when credentials are missing",
);

const badCallback = await request("/api/auth/google/callback?state=aaaaaaaaaaaaaaaaaaaaaaaa&code=bogus");
assert(badCallback.status === 303 && badCallback.headers.get("location")?.includes("/login?error=invalid_state"), "Invalid callback state was not rejected.");
console.log("PASS invalid state and missing state cookie rejected");

const fixture = await request("/api/staging/auth-fixture", { method: "POST" });
if (!fixture.ok) throw new Error(`Auth session fixture failed: ${fixture.status} ${await fixture.text()}`);
const token = sessionToken();
assert(token && /^[A-Za-z0-9_-]{43}$/.test(token), "Opaque 32-byte session cookie was not set.");

const session = await request("/api/auth/session");
assert(session.ok && (await session.json())?.user?.id, "Authenticated session check failed.");

const profile = await request("/api/user/profile");
assert(profile.ok, `Profile route failed: ${profile.status}`);
console.log("PASS opaque session cookie grants access to protected profile route");

const challengeRes = await request("/api/typing/challenges", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ mode: "english", durationSeconds: 15, punctuation: false, numbers: false }),
});
assert(challengeRes.ok, `Challenge creation failed: ${challengeRes.status}`);
const challenge = await challengeRes.json();
assert(typeof challenge.id === "string" && typeof challenge.prompt === "string", "Challenge payload invalid.");

const startChallengeRes = await request(`/api/typing/challenges/${challenge.id}/start`, { method: "POST" });
assert(startChallengeRes.ok, `Challenge start failed: ${startChallengeRes.status}`);

await new Promise((resolve) => setTimeout(resolve, 3_200));

const typedText = challenge.prompt.slice(0, 35);
const idempotencyKey = "smoke_check_idempotency_0001";
const submitScoreRes = await request("/api/scores", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ challengeId: challenge.id, typedText, idempotencyKey }),
});
assert(submitScoreRes.ok, `Score submission failed: ${submitScoreRes.status}`);
const submitted = await submitScoreRes.json();
assert(submitted.success && submitted.score?.wpm > 0, "Verified score response invalid.");

const leaderboardRes = await request("/api/scores?gameMode=all&limit=10");
assert(leaderboardRes.ok, `Leaderboard API failed: ${leaderboardRes.status}`);
const lb = await leaderboardRes.json();
assert(
  Array.isArray(lb.scores) && lb.scores.some((row) => row.user?.username === "worker_check"),
  "Verified score did not appear on global leaderboard.",
);
console.log("PASS server-issued challenge, verified score submission, and global leaderboard");

const logout = await request("/api/auth/logout", { method: "POST" });
assert(logout.ok, `Logout failed: ${logout.status}`);
const afterLogout = await request("/api/auth/session");
assert(!(await afterLogout.json())?.user, "Session survived logout.");
console.log("PASS logout revokes D1 session");
