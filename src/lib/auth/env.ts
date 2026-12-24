import { isVercelRuntimeEnv } from "@/lib/redirect-config";
import type { AuthEnv } from "./env-core";

export type { AuthEnv, RateLimitBinding } from "./env-core";
export {
  getAppEnv,
  getOptionalAuthSecret,
  getTurnstileSecret,
  getTurnstileSiteKey,
  requireAuthSecret,
  requireProviderCredentials,
} from "./env-core";

function readFlag(viteValue: unknown, nodeName: string): string | undefined {
  if (typeof viteValue === "string" && viteValue.length > 0) return viteValue;
  if (typeof process !== "undefined" && process.env) return process.env[nodeName];
  return undefined;
}

export function isNetlifyRuntime(): boolean {
  const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const netlify = readFlag(metaEnv?.VITE_NETLIFY, "NETLIFY");
  const context = readFlag(metaEnv?.VITE_NETLIFY_CONTEXT, "CONTEXT");
  const explicitSandbox = readFlag(metaEnv?.VITE_PREVIEW_SANDBOX, "VITE_PREVIEW_SANDBOX");
  if (explicitSandbox === "true") return true;
  return (
    netlify === "true" &&
    (context === "deploy-preview" || context === "branch-deploy" || context === "production")
  );
}

export function isVercelRuntime(): boolean {
  return isVercelRuntimeEnv();
}

export function isPreviewSandboxRuntime(): boolean {
  return isNetlifyRuntime() || isVercelRuntime();
}

/**
 * Resolve runtime bindings/secrets from Cloudflare Pages Function `env`.
 * Falls back to process.env only in non-production development or preview
 * UI sandboxes; fails closed in production when Pages bindings are absent.
 */
export function resolvePagesEnv(bindings?: AuthEnv | null): AuthEnv {
  if (bindings && typeof bindings === "object" && Object.keys(bindings).length > 0) {
    return bindings;
  }
  const nodeEnv = typeof process !== "undefined" ? process.env?.NODE_ENV : undefined;
  if (nodeEnv !== "production" || isPreviewSandboxRuntime()) {
    return (typeof process !== "undefined" ? process.env : {}) as unknown as AuthEnv;
  }
  throw new Error("Cloudflare Pages environment bindings are unavailable.");
}
