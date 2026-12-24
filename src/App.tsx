import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { VercelRedirect } from "@/components/VercelRedirect";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { attachSessionDwellTracker, trackSessionStartOnce } from "@/lib/analytics/client";
import { isVercelRuntime } from "@/lib/auth/env";
import { getLiveSiteOrigin } from "@/lib/redirect-config";
import { isImmersiveArcadePath } from "@/modules/arcade";
import { HomePage } from "@/pages/HomePage";
import { PracticePage } from "@/pages/PracticePage";

const ResultsPage = lazy(() => import("@/pages/ResultsPage").then((m) => ({ default: m.ResultsPage })));
const LearnPage = lazy(() => import("@/pages/LearnPage").then((m) => ({ default: m.LearnPage })));
const LessonRunnerPage = lazy(() => import("@/pages/LessonRunnerPage").then((m) => ({ default: m.LessonRunnerPage })));
const GamesHubPage = lazy(() => import("@/pages/GamesHubPage").then((m) => ({ default: m.GamesHubPage })));
const ArcadeGamePage = lazy(() => import("@/pages/ArcadeGamePage").then((m) => ({ default: m.ArcadeGamePage })));
const GuidesPage = lazy(() => import("@/pages/GuidesPage").then((m) => ({ default: m.GuidesPage })));
const GuideArticlePage = lazy(() => import("@/pages/GuideArticlePage").then((m) => ({ default: m.GuideArticlePage })));
const LeaderboardPage = lazy(() => import("@/pages/LeaderboardPage").then((m) => ({ default: m.LeaderboardPage })));
const ProfilePage = lazy(() => import("@/pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const LoginPage = lazy(() => import("@/pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const PrivacyPage = lazy(() => import("@/pages/LegalPages").then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import("@/pages/LegalPages").then((m) => ({ default: m.TermsPage })));
const AboutPage = lazy(() => import("@/pages/LegalPages").then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import("@/pages/LegalPages").then((m) => ({ default: m.ContactPage })));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center font-mono text-xs text-[var(--page-ink-muted)]">
      Loading page...
    </div>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isImmersiveArcade = isImmersiveArcadePath(pathname);

  useEffect(() => {
    trackSessionStartOnce();
    return attachSessionDwellTracker();
  }, []);

  const routes = (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/:slug" element={<LessonRunnerPage />} />
        <Route path="/games" element={<GamesHubPage />} />
        <Route path="/games/:slug" element={<ArcadeGamePage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:slug" element={<GuideArticlePage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );

  if (isImmersiveArcade) {
    return (
      <main className="h-dvh w-screen overflow-hidden flex flex-col bg-[#0B0E14]">
        {routes}
      </main>
    );
  }

  return (
    <div className="min-h-full flex flex-col pt-[61px]">
      <Navbar />
      <main className="flex-1">{routes}</main>
      <Footer />
    </div>
  );
}

export function App() {
  const vercelRedirectActive = isVercelRuntime();
  const targetOrigin = vercelRedirectActive ? getLiveSiteOrigin() : null;

  if (vercelRedirectActive) {
    return <VercelRedirect targetOrigin={targetOrigin} />;
  }

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <ScrollToTop />
            <AppShell />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
