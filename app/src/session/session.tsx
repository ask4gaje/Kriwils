import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import * as api from '@/api/endpoints';
import { clearRefreshToken, getRefreshToken, setRefreshToken } from '@/lib/secure';

export type SessionStatus = 'booting' | 'signedOut' | 'signedIn';

interface SessionValue {
  status: SessionStatus;
  token: string | null;
  displayName: string | null;
  signIn: (tokens: api.Tokens) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('booting');
  const [token, setToken] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  // Restore the session from the stored refresh token. The access token stays in memory only.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const refresh = await getRefreshToken();
        if (!refresh) throw new Error('no session');
        const next = await api.refreshTokens(refresh);
        await setRefreshToken(next.refresh_token);
        const profile = await api.getProfile(next.access_token);
        if (cancelled) return;
        setToken(next.access_token);
        setDisplayName(profile.display_name);
        setStatus('signedIn');
      } catch {
        if (!cancelled) setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (tokens: api.Tokens) => {
    await setRefreshToken(tokens.refresh_token);
    setToken(tokens.access_token);
    setDisplayName(tokens.user.display_name);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    const refresh = await getRefreshToken();
    if (refresh) {
      // Keluar tetap berhasil di perangkat meski layanan tidak bisa dihubungi.
      await api.logout(refresh).catch(() => undefined);
    }
    await clearRefreshToken();
    setToken(null);
    setDisplayName(null);
    setStatus('signedOut');
  }, []);

  const value = useMemo(
    () => ({ status, token, displayName, signIn, signOut }),
    [status, token, displayName, signIn, signOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error('useSession dipakai di luar SessionProvider');
  return v;
}
