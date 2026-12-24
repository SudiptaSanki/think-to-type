import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { VercelRedirect } from "@/components/VercelRedirect";
import {
  isNetlifyRuntime,
  isPreviewSandboxRuntime,
  isVercelRuntime,
  resolvePagesEnv,
} from "@/lib/auth/env";
import {
  buildRedirectDestination,
  DEFAULT_LIVE_SITE_URL,
  getLiveSiteOrigin,
  VERCEL_REDIRECT_DELAY_MS,
} from "@/lib/redirect-config";
import { handleSensitiveMiddlewareRequest } from "@/lib/security/sensitive-middleware";

describe("runtime environment fallback guard", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("fails closed in production when neither Cloudflare bindings nor preview runtime is active", () => {
    process.env = { ...originalEnv, NODE_ENV: "production" };
    delete process.env.NETLIFY;
    delete process.env.CONTEXT;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;

    expect(isNetlifyRuntime()).toBe(false);
    expect(isVercelRuntime()).toBe(false);
    expect(isPreviewSandboxRuntime()).toBe(false);
    expect(() => resolvePagesEnv(undefined)).toThrow(
      "Cloudflare Pages environment bindings are unavailable.",
    );
  });

  it("detects Netlify deploy-preview, branch-deploy, and production UI sandbox runtimes safely", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      NETLIFY: "true",
      CONTEXT: "deploy-preview",
      TURNSTILE_SITE_KEY: "",
    };

    expect(isNetlifyRuntime()).toBe(true);
    expect(isVercelRuntime()).toBe(false);
    expect(isPreviewSandboxRuntime()).toBe(true);
    expect(resolvePagesEnv(undefined)).toMatchObject({
      NETLIFY: "true",
      CONTEXT: "deploy-preview",
    });
  });

  it("detects Vercel deployments safely without triggering Netlify flag", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      VERCEL: "1",
      VERCEL_ENV: "production",
    };

    expect(isVercelRuntime()).toBe(true);
    expect(isNetlifyRuntime()).toBe(false);
    expect(isPreviewSandboxRuntime()).toBe(true);
    expect(resolvePagesEnv(undefined)).toMatchObject({
      VERCEL: "1",
      VERCEL_ENV: "production",
    });
  });
});

describe("Vercel live redirector target validation and instant edge redirect", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("defaults to https://thinktotype.pages.dev with zero delay", () => {
    expect(DEFAULT_LIVE_SITE_URL).toBe("https://thinktotype.pages.dev");
    expect(VERCEL_REDIRECT_DELAY_MS).toBe(0);
    expect(getLiveSiteOrigin()).toBe("https://thinktotype.pages.dev");
  });

  it("accepts explicit https non-placeholder destinations and preserves paths", () => {
    const origin = getLiveSiteOrigin("https://thinktotype.pages.dev/practice");
    expect(origin).toBe("https://thinktotype.pages.dev");
    expect(buildRedirectDestination(origin!, "/learn/home-row-anchors", "?mode=focus")).toBe(
      "https://thinktotype.pages.dev/learn/home-row-anchors?mode=focus",
    );
  });

  it("rejects placeholders, http links, and vercel.app loop targets", () => {
    expect(getLiveSiteOrigin("https://YOUR-LIVE-SITE-URL.example")).toBeNull();
    expect(getLiveSiteOrigin("https://demo.example")).toBeNull();
    expect(getLiveSiteOrigin("https://think-to-type.vercel.app")).toBeNull();
    expect(getLiveSiteOrigin("http://thinktotype.com")).toBeNull();
    expect(getLiveSiteOrigin("javascript:alert(1)")).toBeNull();
  });

  it("configures instant edge 301 redirects for every path on Netlify and Vercel including /v1", async () => {
    const vercelConfig = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as {
      framework?: string | null;
      installCommand?: string;
      buildCommand?: string;
      outputDirectory?: string;
      redirects?: Array<{ source: string; destination: string; statusCode: number }>;
      rewrites?: Array<{ source: string; destination: string }>;
    };
    expect(vercelConfig.framework).toBeNull();
    expect(vercelConfig.installCommand).toContain("Skipping install");
    expect(vercelConfig.buildCommand).toContain("build-redirector.mjs");
    expect(vercelConfig.buildCommand).not.toContain("--with-v1");
    expect(vercelConfig.outputDirectory).toBe(".vercel-redirect");
    expect(vercelConfig.rewrites).toBeUndefined();
    expect(vercelConfig.redirects).toContainEqual({
      source: "/",
      destination: "https://thinktotype.pages.dev/",
      statusCode: 301,
    });
    expect(vercelConfig.redirects).toContainEqual({
      source: "/:path*",
      destination: "https://thinktotype.pages.dev/:path*",
      statusCode: 301,
    });

    const netlifyConfig = fs.readFileSync("netlify.toml", "utf8");
    expect(netlifyConfig).toContain("build-redirector.mjs");
    expect(netlifyConfig).toContain('publish = ".netlify-redirect"');
    expect(netlifyConfig).toContain('NETLIFY_NEXT_PLUGIN_SKIP = "true"');
    expect(netlifyConfig).toContain('to = "https://thinktotype.pages.dev/:splat"');
    expect(netlifyConfig).toContain("force = true");
    expect(netlifyConfig).not.toContain("npm run build");
    expect(netlifyConfig).not.toContain('to = "/index.html"');
    expect(fs.existsSync("scripts/v1-glance.html")).toBe(false);

    const redirectorWorkflow = fs.readFileSync(".github/workflows/redirector.yml", "utf8");
    expect(redirectorWorkflow).toContain("node scripts/build-redirector.mjs --out .vercel-redirect");
    expect(redirectorWorkflow).not.toContain("--out .vercel-redirect --with-v1");
    expect(redirectorWorkflow).toContain("node scripts/build-redirector.mjs --out .netlify-redirect");
    expect(redirectorWorkflow).toContain(".github/workflows/redirector.yml");
    expect(redirectorWorkflow).not.toContain("npm run build");

    const vercelWorkflow = fs.readFileSync(".github/workflows/deploy-vercel-redirector.yml", "utf8");
    expect(vercelWorkflow).toContain("github.repository == 'thinktotype/think-to-type'");
    expect(vercelWorkflow).toContain("node scripts/build-redirector.mjs --out .vercel-redirect");
    expect(vercelWorkflow).not.toContain("--with-v1");
    expect(vercelWorkflow).not.toContain("v1-glance.html");
    expect(vercelWorkflow).toContain("vercel@69.10.0 deploy --prod --yes");
    expect(vercelWorkflow).not.toContain("vercel@latest");
    expect(vercelWorkflow).not.toContain("SudiptaSanki/think-to-type");
    expect(vercelWorkflow).not.toContain("npm run build");

    const html = renderToStaticMarkup(
      createElement(VercelRedirect, { targetOrigin: "https://thinktotype.pages.dev" }),
    );
    expect(html).toContain("Redirecting...");
    expect(html).toContain('href="https://thinktotype.pages.dev"');

    const sensitiveResponse = await handleSensitiveMiddlewareRequest(
      new Request("https://thinktotype.pages.dev/.env.local"),
      async () => new Response("ok"),
    );
    expect(sensitiveResponse.status).toBe(404);
  });
});
