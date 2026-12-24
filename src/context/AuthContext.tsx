import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { isPreviewSandboxRuntime } from "@/lib/auth/env";
import type { AuthUser } from "@/types/auth";

interface SessionPayload {
  user?: AuthUser | null;
  linkedProviders?: string[];
  turnstileSiteKey?: string;
}

interface AuthContextValue {
  loading: boolean;
  user: AuthUser | null;
  linkedProviders: string[];
  turnstileSiteKey: string;
  previewMode: boolean;
  refreshSession: () => Promise<void>;
}

const fallbackSiteKey =
  (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
    ?.VITE_TURNSTILE_SITE_KEY?.trim() ?? "";

const AuthContext = createContext<AuthContextValue>({
  loading: true,
  user: null,
  linkedProviders: [],
  turnstileSiteKey: fallbackSiteKey,
  previewMode: isPreviewSandboxRuntime(),
  refreshSession: async () => undefined,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState(fallbackSiteKey);
  const [previewMode, setPreviewMode] = useState(isPreviewSandboxRuntime());

  const refreshSession = useCallback(async () => {
    if (isPreviewSandboxRuntime()) {
      setUser(null);
      setLinkedProviders([]);
      setPreviewMode(true);
      setLoading(false);
      return;
    }

    try {
      let response = await fetch("/api/auth/session", { cache: "no-store" });
      if (response.status === 409) {
        // Another request won the 24h rotation race and its Set-Cookie has
        // updated the cookie jar; retry once with the fresh token.
        response = await fetch("/api/auth/session", { cache: "no-store" });
      }
      if (response.status === 404) {
        // Plain static Vite preview without Pages Functions running.
        setPreviewMode(true);
        setUser(null);
        setLinkedProviders([]);
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as SessionPayload;
      setUser(data.user ?? null);
      setLinkedProviders(Array.isArray(data.linkedProviders) ? data.linkedProviders : []);
      if (typeof data.turnstileSiteKey === "string") {
        setTurnstileSiteKey(data.turnstileSiteKey || fallbackSiteKey);
      }
      setPreviewMode(false);
    } catch {
      // Keep prior state or fail gracefully on transient offline state.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  return (
    <AuthContext.Provider
      value={{
        loading,
        user,
        linkedProviders,
        turnstileSiteKey,
        previewMode,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
