import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { deleteAppStorageItem, getAppStorageItem, setAppStorageItem } from "@/lib/app-storage";

export type MobileUser = {
  id: string;
  name: string | null;
  email: string | null;
  role: string | null;
  organizationId?: string;
  organizationName?: string;
};

type StoredSession = { token: string; user: MobileUser; expiresAt: string };
type SessionContextValue = {
  token: string | null;
  user: MobileUser | null;
  loading: boolean;
  signIn: (email: string, password: string, organizationCode?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const SESSION_KEY = "projectflow.mobile.session";
const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [storedSession, setStoredSession] = useState<StoredSession | null>(null);
  const [loading, setLoading] = useState(true);

  const saveSession = useCallback(async (nextSession: StoredSession | null) => {
    if (nextSession) await setAppStorageItem(SESSION_KEY, JSON.stringify(nextSession), "session");
    else await deleteAppStorageItem(SESSION_KEY, "session");
    setStoredSession(nextSession);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!storedSession) return;
    const result = await apiRequest<{ user: Omit<MobileUser, "role">; role: string | null }>(
      "/api/mobile/session",
      storedSession.token,
    );
    await saveSession({
      ...storedSession,
      user: { ...result.user, role: result.role },
    });
  }, [saveSession, storedSession]);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const serialized = await getAppStorageItem(SESSION_KEY, "session");
        if (!serialized) return;
        const parsed: unknown = JSON.parse(serialized);
        if (
          typeof parsed !== "object" ||
          parsed === null ||
          !("token" in parsed) ||
          typeof parsed.token !== "string" ||
          !("expiresAt" in parsed) ||
          typeof parsed.expiresAt !== "string" ||
          !("user" in parsed)
        ) {
          await deleteAppStorageItem(SESSION_KEY, "session");
          return;
        }
        const session = parsed as StoredSession;
        if (Date.parse(session.expiresAt) <= Date.now()) {
          await deleteAppStorageItem(SESSION_KEY, "session");
          return;
        }
        if (active) setStoredSession(session);
      } catch (reason) {
        console.error("Unable to restore the saved sign-in session.", reason);
      } finally {
        if (active) setLoading(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string, organizationCode?: string) => {
    const result = await apiRequest<StoredSession>("/api/mobile/auth/login", null, {
      method: "POST",
      body: { email, password, ...(organizationCode ? { organizationCode } : {}) },
    });
    await saveSession(result);
  }, [saveSession]);

  const signOut = useCallback(async () => saveSession(null), [saveSession]);

  const value = useMemo<SessionContextValue>(
    () => ({
      token: storedSession?.token ?? null,
      user: storedSession?.user ?? null,
      loading,
      signIn,
      signOut,
      refreshUser,
    }),
    [loading, refreshUser, signIn, signOut, storedSession],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used within SessionProvider.");
  return context;
}
