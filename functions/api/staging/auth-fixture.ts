import { handleAuthFixture } from "@/lib/api/staging";
import type { PagesBindings } from "@/lib/auth/request";
import { noStoreJson } from "@/lib/auth/responses";

export const onRequestPost: PagesFunction<PagesBindings> = (context) => {
  return handleAuthFixture(context.request, context.env);
};

export const onRequest: PagesFunction<PagesBindings> = () => {
  return noStoreJson({ error: "Not found." }, { status: 404 });
};
