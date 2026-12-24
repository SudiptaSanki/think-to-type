import { noStoreJson } from "@/lib/auth/responses";

/**
 * Catch unmatched /api/* routes and unsupported methods so API probes return
 * JSON 404/405 with security headers instead of falling back to SPA HTML.
 */
export const onRequest: PagesFunction = () => {
  return noStoreJson({ error: "Not found." }, { status: 404 });
};
