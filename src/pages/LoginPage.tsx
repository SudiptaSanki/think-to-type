import { Navigate, useSearchParams } from "react-router-dom";
import { LoginForm } from "@/components/LoginForm";
import { useAuth } from "@/context/AuthContext";
import { loginErrorMessage } from "@/lib/auth/errors";
import { safeRedirectPath } from "@/lib/auth/redirects";
import { usePageMeta } from "@/lib/seo/usePageMeta";

export function LoginPage() {
  usePageMeta({
    title: "Sign In | Think to Type",
    description: "Optional sign-in with Google or GitHub to claim a username and save verified leaderboard scores.",
    path: "/login",
    noindex: true,
  });
  const [searchParams] = useSearchParams();
  const { loading, user, turnstileSiteKey, previewMode } = useAuth();
  const redirectTo = safeRedirectPath(searchParams.get("redirect"), "/profile");
  const errorCode = searchParams.get("error") ?? undefined;

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  return (
    <LoginForm
      siteKey={turnstileSiteKey}
      redirectTo={redirectTo}
      error={errorCode ? loginErrorMessage(errorCode) : ""}
      previewMode={previewMode}
    />
  );
}
