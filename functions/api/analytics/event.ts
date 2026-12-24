import { handleAnalyticsEvent } from "@/lib/api/analytics";
import type { PagesBindings } from "@/lib/auth/request";
import { noStoreJson } from "@/lib/auth/responses";

export const onRequestPost: PagesFunction<PagesBindings> = (context) => {
  return handleAnalyticsEvent(context.request, context.env);
};

export const onRequest: PagesFunction = () => {
  return noStoreJson({ error: "Method not allowed." }, { status: 405 });
};
