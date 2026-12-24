import { useSearchParams } from "react-router-dom";
import { ProfileClient } from "@/components/ProfileClient";
import { useAuth } from "@/context/AuthContext";
import { linkErrorMessage } from "@/lib/auth/errors";
import { usePageMeta } from "@/lib/seo/usePageMeta";
import { parseAuthProvider } from "@/types/auth";

export function ProfilePage() {
  usePageMeta({
    title: "Profile | Think to Type",
    description: "Manage your optional Think to Type username, connected sign-in providers, and saved scores.",
    path: "/profile",
    noindex: true,
  });
  const [searchParams] = useSearchParams();
  const { user, linkedProviders, turnstileSiteKey, previewMode } = useAuth();

  const linked = parseAuthProvider(searchParams.get("linked"));
  const errorCode = searchParams.get("error") ?? undefined;
  const notice = linked
    ? `${linked === "google" ? "Google" : "GitHub"} linked successfully.`
    : previewMode
      ? "Preview sandbox mode: sign-in and persistent profile history are disabled in UI previews."
      : "";

  return (
    <ProfileClient
      key={`${user?.id ?? "guest"}:${user?.username ?? ""}`}
      user={user}
      linkedProviders={linkedProviders}
      siteKey={turnstileSiteKey}
      notice={notice}
      linkError={errorCode ? linkErrorMessage(errorCode) : ""}
    />
  );
}
