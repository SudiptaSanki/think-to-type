import { describe, expect, it } from "vitest";
import { blockedSensitiveResponse, handleSensitiveMiddlewareRequest } from "@/lib/security/sensitive-middleware";
import { isSensitiveRequestPath } from "@/lib/security/sensitive-paths";

describe("honeypot sensitive paths", () => {
  it("blocks repository, config, credential, and admin decoy paths", () => {
    for (const path of [
      "/.git/config",
      "/.env.local",
      "/.ssh/id_rsa",
      "/.aws/credentials",
      "/.docker/config.json",
      "/config.json",
      "/config.yaml",
      "/id_rsa",
      "/id_ed25519.pub",
      "/wp-admin/install.php",
      "/backup.sql",
    ]) {
      expect(isSensitiveRequestPath(path), path).toBe(true);
    }
  });

  it("does not block ordinary app routes", () => {
    for (const path of ["/", "/practice", "/guides/how-wpm-accuracy-consistency-work", "/api/auth/session"]) {
      expect(isSensitiveRequestPath(path), path).toBe(false);
    }
  });

  it("returns a generic no-store 404 for blocked paths", async () => {
    const response = blockedSensitiveResponse("GET");
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
  });

  it("never calls next() for blocked paths and passes through normal paths", async () => {
    const blocked = await handleSensitiveMiddlewareRequest(
      new Request("https://example.com/.env.local"),
      async () => new Response("ok"),
    );
    expect(blocked.status).toBe(404);

    const allowed = await handleSensitiveMiddlewareRequest(
      new Request("https://example.com/practice"),
      async () => new Response("ok"),
    );
    expect(await allowed.text()).toBe("ok");
  });
});
