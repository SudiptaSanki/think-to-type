import { getOptionalAuthSecret } from "@/lib/auth/env-core";
import type { PagesBindings } from "@/lib/auth/request";
import { handleSensitiveMiddlewareRequest } from "@/lib/security/sensitive-middleware";

export const onRequest: PagesFunction<PagesBindings> = (context) => {
  return handleSensitiveMiddlewareRequest(
    context.request,
    () => context.next(),
    getOptionalAuthSecret(context.env),
  );
};
