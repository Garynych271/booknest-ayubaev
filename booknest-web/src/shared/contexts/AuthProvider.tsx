import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';
import { getMe, register as registerUser, signIn as authenticate } from '../../api/auth';
import { readTokens, saveTokens } from '../../api/client';
import type { CurrentUser } from '../../types';
import { AuthContext } from './auth';

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    if (readTokens()) getMe().then(value => { if (active) setUser(value); })
      .catch(() => { if (active) saveTokens(null); }).finally(() => { if (active) setReady(true); });
    else queueMicrotask(() => { if (active) setReady(true); });
    const unauthorized = () => setUser(null);
    window.addEventListener('booknest:unauthorized', unauthorized);
    return () => { active = false; window.removeEventListener('booknest:unauthorized', unauthorized); };
  }, []);
  const signIn = useCallback(async (email: string, password: string) => {
    setUser(await authenticate(email, password));
  }, []);
  const register = useCallback(async (email: string, password: string) => {
    setUser(await registerUser(email, password));
  }, []);
  const signOut = useCallback(() => { saveTokens(null); setUser(null); }, []);
  const value = useMemo(() => ({ user, ready, signIn, register, signOut }),
    [user, ready, signIn, register, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
