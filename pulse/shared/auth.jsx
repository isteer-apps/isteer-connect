import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, APP, onSessionExpired, tokens, ApiError } from './api';

const AuthCtx = createContext(null);

/** Session for one Pulse app. The admin app only accepts Pulse admins. */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, admin: false });

  const loadMe = useCallback(async () => {
    if (APP === 'admin') {
      const r = await api('/pulse/admin/me');
      return { user: r.user, admin: true };
    }
    const me = await api('/pulse/me');
    return { user: me.user, admin: me.admin, me };
  }, []);

  useEffect(() => {
    onSessionExpired(() => setState({ status: 'out', user: null, admin: false }));
    if (!tokens.refresh) { setState({ status: 'out', user: null, admin: false }); return; }
    loadMe().then((r) => setState({ status: 'in', ...r }))
      .catch((e) => {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) { tokens.clear(); setState({ status: 'out', user: null, admin: false, error: e.status === 403 ? e.message : null }); }
        else setState({ status: 'error', user: null, admin: false, error: e.message });
      });
  }, [loadMe]);

  const value = useMemo(() => ({
    ...state,
    async start(email) { await api('/auth/pulse/start', { method: 'POST', body: { email }, auth: false }); },
    /** Returns {newUser, signupToken, suggestedName} for first-time users, otherwise signs in. */
    async verify(email, code) {
      const r = await api('/auth/pulse/verify', { method: 'POST', body: { email, code, app: APP }, auth: false });
      if (r.newUser) return r;
      tokens.set(r.accessToken, r.refreshToken);
      const me = await loadMe();
      setState({ status: 'in', ...me });
      return r;
    },
    async complete(signupToken, fullName) {
      const r = await api('/auth/pulse/complete', { method: 'POST', body: { signupToken, fullName, app: APP }, auth: false });
      tokens.set(r.accessToken, r.refreshToken);
      const me = await loadMe();
      setState({ status: 'in', ...me });
    },
    async retry() {
      setState((s) => ({ ...s, status: 'loading' }));
      try { const r = await loadMe(); setState({ status: 'in', ...r }); }
      catch (e) { setState({ status: 'error', user: null, admin: false, error: e.message }); }
    },
    async logout() {
      const rt = tokens.refresh;
      tokens.clear();
      setState({ status: 'out', user: null, admin: false });
      if (rt) api('/auth/logout', { method: 'POST', body: { refreshToken: rt }, auth: false }).catch(() => {});
    },
    setUser(user) { setState((s) => ({ ...s, user })); }
  }), [state, loadMe]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
