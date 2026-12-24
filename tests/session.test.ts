import { beforeEach, describe, expect, it } from "vitest";
import {
  createSession,
  readSession,
  readSessionWithMeta,
  revokeAllSessions,
  revokeSession,
} from "@/lib/auth/session";
import { sha256Hex } from "@/lib/auth/crypto";
import { FakeDb } from "./helpers/fake-db";

describe("opaque sessions", () => {
  let prisma: FakeDb;
  let userId: string;
  const now = new Date("2026-11-13T12:00:00.000Z");

  beforeEach(() => {
    prisma = new FakeDb();
    userId = prisma.seedUser({ email: "user@example.com", emailVerified: now }).id;
  });

  it("stores only the SHA-256 hash of the raw token", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const stored = prisma.authSessions[0];
    expect(created.token).toHaveLength(43);
    expect(stored.tokenHash).toBe(await sha256Hex(created.token));
    expect(stored.tokenHash).not.toBe(created.token);
    expect(JSON.stringify(stored)).not.toContain(created.token);
  });

  it("reads an active session and returns the user", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const read = await readSession(prisma.asDb(), created.token, { now });
    expect(read?.user.id).toBe(userId);
    expect(read?.rotated).toBe(false);
  });

  it("rejects unknown, expired, and revoked tokens", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    expect(await readSession(prisma.asDb(), "x".repeat(43), { now })).toBeNull();

    const expired = await createSession(prisma.asDb(), userId, {
      now,
      expiresAt: new Date(now.getTime() - 1_000),
    });
    expect(await readSession(prisma.asDb(), expired.token, { now })).toBeNull();

    await revokeSession(prisma.asDb(), created.token, now);
    expect(await readSession(prisma.asDb(), created.token, { now })).toBeNull();
  });

  it("rotates sessions older than 24 hours and revokes the old token", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const later = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const rotated = await readSession(prisma.asDb(), created.token, { now: later });

    expect(rotated?.rotated).toBe(true);
    expect(rotated?.token).toBeTruthy();
    expect(rotated?.token).not.toBe(created.token);
    expect(await readSession(prisma.asDb(), created.token, { now: later })).toBeNull();
    expect(await readSession(prisma.asDb(), rotated!.token, { now: later })).not.toBeNull();
    expect(prisma.authSessions.filter((session) => session.userId === userId)).toHaveLength(2);
  });

  it("allows only one concurrent request to rotate a session", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const later = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const results = await Promise.all([
      readSession(prisma.asDb(), created.token, { now: later }),
      readSession(prisma.asDb(), created.token, { now: later }),
    ]);

    const successful = results.filter((result) => result?.rotated);
    expect(successful).toHaveLength(1);
    expect(results.filter((result) => result === null)).toHaveLength(1);
    expect(prisma.authSessions.filter((session) => session.revokedAt === null)).toHaveLength(1);
  });

  it("distinguishes concurrent rotation loss from explicit logout", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const later = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const results = await Promise.all([
      readSessionWithMeta(prisma.asDb(), created.token, { now: later }),
      readSessionWithMeta(prisma.asDb(), created.token, { now: later }),
    ]);

    expect(results.filter((r) => r.session?.rotated)).toHaveLength(1);
    expect(results.filter((r) => r.session === null && r.rotatedConcurrently)).toHaveLength(1);

    const active = results.find((r) => r.session?.token)?.session?.token ?? null;
    await revokeSession(prisma.asDb(), active, later);
    const afterLogout = await readSessionWithMeta(prisma.asDb(), active, { now: later });
    expect(afterLogout).toEqual({ session: null, rotatedConcurrently: false });
  });

  it("touches lastUsedAt after five minutes", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const later = new Date(now.getTime() + 6 * 60 * 1000);
    await readSession(prisma.asDb(), created.token, { now: later });
    expect(prisma.authSessions[0].lastUsedAt.getTime()).toBe(later.getTime());
  });

  it("revokes every session for a user", async () => {
    await createSession(prisma.asDb(), userId, { now });
    await createSession(prisma.asDb(), userId, { now });
    expect(await revokeAllSessions(prisma.asDb(), userId, now)).toBe(2);
    expect(prisma.authSessions.every((session) => session.revokedAt !== null)).toBe(true);
  });

  it("stores peppered token hashes when a secret is provided", async () => {
    const secret = "session-pepper-test-secret-0123456789ab";
    const created = await createSession(prisma.asDb(), userId, { now, secret });
    expect(prisma.authSessions[0].tokenHash).toMatch(/^v2:[0-9a-f]{64}$/);
    expect(prisma.authSessions[0].tokenHash).not.toBe(await sha256Hex(created.token));
    const read = await readSession(prisma.asDb(), created.token, { now, secret });
    expect(read?.user.id).toBe(userId);
    await revokeSession(prisma.asDb(), created.token, now, secret);
    expect(await readSession(prisma.asDb(), created.token, { now, secret })).toBeNull();
  });

  it("upgrades a legacy SHA-256 session row to the peppered form on read", async () => {
    const secret = "session-pepper-test-secret-0123456789ab";
    const created = await createSession(prisma.asDb(), userId, { now });
    expect(prisma.authSessions[0].tokenHash).toBe(await sha256Hex(created.token));

    const read = await readSession(prisma.asDb(), created.token, { now, secret });
    expect(read?.user.id).toBe(userId);
    expect(prisma.authSessions[0].tokenHash).toMatch(/^v2:[0-9a-f]{64}$/);
    expect(await readSession(prisma.asDb(), created.token, { now, secret })).not.toBeNull();
  });

  it("caps sliding renewal at the 90-day absolute expiry", async () => {
    let current = await createSession(prisma.asDb(), userId, { now });
    // Walk the rotation chain so the token never lapses before day 89.
    for (const day of [25, 50, 75]) {
      const at = new Date(now.getTime() + day * 24 * 60 * 60 * 1000);
      const rotated = await readSession(prisma.asDb(), current.token, { now: at });
      expect(rotated?.rotated).toBe(true);
      current = { ...current, token: rotated!.token! };
    }

    const day89 = new Date(now.getTime() + 89 * 24 * 60 * 60 * 1000);
    const rotated = await readSession(prisma.asDb(), current.token, { now: day89 });
    expect(rotated?.rotated).toBe(true);
    expect(rotated!.expiresAt.getTime()).toBe(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    const day91 = new Date(now.getTime() + 91 * 24 * 60 * 60 * 1000);
    expect(await readSession(prisma.asDb(), rotated!.token!, { now: day91 })).toBeNull();
  });

  it("revokes the whole family when a rotated token is replayed after the grace window", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const rotationTime = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const rotated = await readSession(prisma.asDb(), created.token, { now: rotationTime });
    expect(rotated?.rotated).toBe(true);

    const replayTime = new Date(rotationTime.getTime() + 10 * 60 * 1000);
    const replay = await readSessionWithMeta(prisma.asDb(), created.token, { now: replayTime });
    expect(replay.session).toBeNull();
    expect(replay.reuseDetected).toBe(true);
    // The legitimately rotated successor is revoked as part of the family.
    expect(await readSession(prisma.asDb(), rotated!.token!, { now: replayTime })).toBeNull();
  });

  it("treats replay inside the grace window as a concurrent rotation, not theft", async () => {
    const created = await createSession(prisma.asDb(), userId, { now });
    const rotationTime = new Date(now.getTime() + 25 * 60 * 60 * 1000);
    const rotated = await readSession(prisma.asDb(), created.token, { now: rotationTime });

    const replayTime = new Date(rotationTime.getTime() + 60 * 1000);
    const replay = await readSessionWithMeta(prisma.asDb(), created.token, { now: replayTime });
    expect(replay).toEqual({ session: null, rotatedConcurrently: true });
    expect(await readSession(prisma.asDb(), rotated!.token!, { now: replayTime })).not.toBeNull();
  });
});
