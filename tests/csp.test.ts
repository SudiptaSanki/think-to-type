import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTENT_SECURITY_POLICY } from "@/lib/security/csp";

describe("Content Security Policy configuration", () => {
  it("uses a restrictive policy with required app, OAuth, Turnstile, and analytics origins", () => {
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("object-src 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("form-action 'self' https://accounts.google.com https://github.com");
    expect(CONTENT_SECURITY_POLICY).toContain("https://challenges.cloudflare.com");
    expect(CONTENT_SECURITY_POLICY).toContain("https://static.cloudflareinsights.com");
    expect(CONTENT_SECURITY_POLICY).toContain("https://cloudflareinsights.com");
    expect(CONTENT_SECURITY_POLICY).toContain("https://images.unsplash.com");
    expect(CONTENT_SECURITY_POLICY).toContain("https://avatars.githubusercontent.com");
    expect(CONTENT_SECURITY_POLICY).toContain("https://lh3.googleusercontent.com");
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/unsafe-inline|unsafe-eval|\*\./);
  });

  it("keeps public/_headers synchronized with src/lib/security/csp.ts", () => {
    const headersFile = fs.readFileSync("public/_headers", "utf8");
    expect(headersFile).toContain(CONTENT_SECURITY_POLICY);
    expect(headersFile).toContain("Strict-Transport-Security: max-age=31536000");
  });
});
