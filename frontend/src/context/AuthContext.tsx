import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { requestDemoToken } from "@/lib/api";
import type { DemoRole, ProfileSummary } from "@/types/api";

interface StoredAuth {
  token: string;
  profile: ProfileSummary;
}

interface AuthContextValue {
  token: string | null;
  profile: ProfileSummary | null;
  isAuthenticating: boolean;
  authError: string | null;
  signInAsRole: (role: DemoRole) => Promise<StoredAuth>;
  signOut: () => void;
}

const STORAGE_KEY = "campus_drops_demo_auth";

function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (typeof parsed.token === "string" && parsed.profile?.user_id) {
      return { token: parsed.token, profile: parsed.profile };
    }
    return null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => loadStoredAuth());
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const signInAsRole = useCallback(async (role: DemoRole): Promise<StoredAuth> => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const response = await requestDemoToken(role);
      const next: StoredAuth = {
        token: response.access_token,
        profile: response.profile,
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setAuth(next);
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to sign in.";
      setAuthError(message);
      throw err;
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  const signOut = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setAuth(null);
    setAuthError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token: auth?.token ?? null,
      profile: auth?.profile ?? null,
      isAuthenticating,
      authError,
      signInAsRole,
      signOut,
    }),
    [auth, isAuthenticating, authError, signInAsRole, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}