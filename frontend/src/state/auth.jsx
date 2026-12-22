import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokens, onSessionExpired } from '../api/client';
import { startRealtime, stopRealtime, subscribe } from '../api/realtime';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState({ allowedDomain: 'isteer.com', vapidPublicKey: null });
  const [ready, setReady] = useState(false);
  const [unread, setUnread] = useState({ notifications: 0, dms: 0, chats: 0 });

  const loadMe = useCallback(async () => {
    const me = await api('/me');
    setUser(me);
    return me;
  }, []);

  const refreshUnread = useCallback(async () => {
    try { setUnread(await api('/notifications/unread')); } catch { /* offline */ }
  }, []);

  useEffect(() => {
    onSessionExpired(() => setUser(null));
    api('/config', { auth: false }).then(setConfig).catch(() => {});
    (async () => {
      if (tokens.refresh) { try { await loadMe(); } catch { /* signed out */ } }
      setReady(true);
    })();
  }, [loadMe]);

  useEffect(() => {
    if (!user) { stopRealtime(); return; }
    startRealtime();
    refreshUnread();
    const off = subscribe('/user/queue/events', (evt) => {
      if (evt?.type === 'notification' || evt?.type === 'dm' || evt?.type === 'message') refreshUnread();
      window.dispatchEvent(new CustomEvent('isteer:event', { detail: evt }));
    });
    const onFocus = () => refreshUnread();
    window.addEventListener('focus', onFocus);
    return () => { off(); window.removeEventListener('focus', onFocus); };
  }, [user?.id, refreshUnread]);

  const signIn = useCallback((data) => {
    tokens.set(data.accessToken, data.refreshToken);
    setUser(data.user);
  }, []);

  const signOut = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST', body: { refreshToken: tokens.refresh } }); } catch { /* ignore */ }
    tokens.clear(); setUser(null);
  }, []);

  const value = useMemo(() => ({
    user, setUser, ready, config, signIn, signOut, loadMe, unread, refreshUnread,
    isAdmin: user?.role === 'ADMIN'
  }), [user, ready, config, signIn, signOut, loadMe, unread, refreshUnread]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
