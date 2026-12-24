import { cookieName, SESSION_COOKIE_BASE, setSessionCookie } from "@/lib/auth/cookies";
import { getOptionalAuthSecret } from "@/lib/auth/env-core";
import { requireD1Db, type PagesBindings } from "@/lib/auth/request";
import { noStoreJson } from "@/lib/auth/responses";
import { createSession } from "@/lib/auth/session";
import { isUniqueConstraintError } from "@/lib/db";

function isLocalHostRequest(request: Request): boolean {
  const url = new URL(request.url);
  return ["localhost", "127.0.0.1"].includes(url.hostname);
}

/**
 * Local-only D1 probe for smoke tests against `wrangler pages dev`.
 */
export async function handleD1Probe(request: Request, bindings: PagesBindings): Promise<Response> {
  if (bindings.STAGING_D1_PROBE_ENABLED !== "true" || !isLocalHostRequest(request)) {
    return noStoreJson({ error: "Not found." }, { status: 404 });
  }

  const db = requireD1Db(bindings);
  const stateHash = `staging-probe-${crypto.randomUUID()}`;
  const initialExpiry = new Date(Date.now() + 60_000);
  const updatedExpiry = new Date(Date.now() + 120_000);
  const rateKey = `probe-${crypto.randomUUID()}`;
  const probeUserId = `d1-probe-${crypto.randomUUID()}`;
  const probeEmail = `${crypto.randomUUID()}@example.invalid`;
  const probeUsername = `probe_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const probeProvider = `probe-${crypto.randomUUID()}`;
  const windowStart = new Date(Math.floor(Date.now() / 60_000) * 60_000);
  const rateExpiry = new Date(windowStart.getTime() + 120_000);

  try {
    await db.createOAuthStateRow({
      stateHash,
      provider: "google",
      encryptedPayload: "v1.probe.probe",
      redirectTo: "/profile",
      linkUserId: null,
      createdAt: new Date(),
      expiresAt: initialExpiry,
    });
    const created = await db.findOAuthStateByHash(stateHash);
    if (!created || created.redirectTo !== "/profile") {
      throw new Error("D1 read did not match the inserted OAuthState record.");
    }

    const updated = await db.updateOAuthStateForProbe(stateHash, "/practice", updatedExpiry);
    if (!updated || updated.redirectTo !== "/practice" || updated.expiresAt.getTime() !== updatedExpiry.getTime()) {
      throw new Error("D1 update was not persisted.");
    }

    const firstCount = await db.incrementRateLimit(rateKey, windowStart, rateExpiry);
    const secondCount = await db.incrementRateLimit(rateKey, windowStart, rateExpiry);
    if (firstCount !== 1 || secondCount !== 2) {
      throw new Error("D1 rate-limit upsert did not increment atomically.");
    }

    const probeUser = await db.createUser({
      id: probeUserId,
      email: probeEmail,
      username: probeUsername,
    });
    const accountAttempts = await Promise.allSettled([
      db.createAccount({ userId: probeUser.id, type: "oauth", provider: probeProvider, providerAccountId: "identity-a" }),
      db.createAccount({ userId: probeUser.id, type: "oauth", provider: probeProvider, providerAccountId: "identity-b" }),
    ]);
    const linked = accountAttempts.filter((attempt) => attempt.status === "fulfilled").length;
    const rejected = accountAttempts.filter((attempt) => attempt.status === "rejected");
    const uniqueConflict = rejected.length === 1 && "reason" in rejected[0] && isUniqueConstraintError(rejected[0].reason);
    if (linked !== 1 || !uniqueConflict) {
      throw new Error("D1 provider-per-user uniqueness was not race safe.");
    }
    await db.deleteUser(probeUser.id);

    await db.deleteRateLimitsByKey(rateKey);
    await db.deleteOAuthStateByHash(stateHash);
    const deleted = await db.findOAuthStateByHash(stateHash);
    if (deleted) throw new Error("D1 delete was not persisted.");

    const userCount = await db.countUsers();
    return noStoreJson({
      ok: true,
      userCount,
      operations: ["create", "read", "update", "delete", "raw-upsert", "provider-user-unique-race"],
    });
  } catch (error) {
    console.error("D1 probe failed:", error instanceof Error ? error.name : "unknown");
    return noStoreJson({ ok: false, error: "D1 probe failed." }, { status: 500 });
  }
}

/**
 * Local-only fixture used by smoke-pages.mjs to exercise the opaque session
 * flow without external OAuth credentials.
 */
export async function handleAuthFixture(
  request: Request,
  bindings: PagesBindings,
): Promise<Response> {
  if (bindings.STAGING_AUTH_FIXTURE_ENABLED !== "true" || !isLocalHostRequest(request)) {
    return noStoreJson({ error: "Not found." }, { status: 404 });
  }

  const db = requireD1Db(bindings);
  const url = new URL(request.url);
  const alternateFixture = url.searchParams.get("alternate") === "true";
  const fixtureEmail = alternateFixture ? "worker-check-alternate@example.invalid" : "worker-check@example.invalid";
  const fixtureUsername = alternateFixture ? "worker_alt_check" : "worker_check";
  let user = await db.findUserByEmail(fixtureEmail);
  if (!user) {
    user = await db.createUser({
      name: alternateFixture ? "Local Worker Alternate Check" : "Local Worker Session Check",
      email: fixtureEmail,
      emailVerified: new Date(),
      username: fixtureUsername,
    });
  } else if (user.username !== fixtureUsername) {
    user = await db.updateUserUsername(user.id, fixtureUsername);
  }

  const expired = url.searchParams.has("expired");
  const expiresAt = new Date(Date.now() + (expired ? -1_000 : 10 * 60_000));
  const session = await createSession(db, user.id, {
    expiresAt,
    secret: getOptionalAuthSecret(bindings),
  });

  const secure = url.protocol === "https:";
  const response = noStoreJson({
    ok: true,
    expires: session.expiresAt.toISOString(),
    expired,
  });
  if (expired) {
    // Keep an expired fixture cookie in the jar so the backend rejects the stale session.
    response.headers.append(
      "Set-Cookie",
      `${cookieName(SESSION_COOKIE_BASE, secure)}=${encodeURIComponent(session.token)}; Path=/; Max-Age=60; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`,
    );
  } else {
    setSessionCookie(response, session.token, session.expiresAt, secure);
  }
  return response;
}
