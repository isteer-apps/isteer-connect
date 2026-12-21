/* API client shared by both Pulse apps: short-lived access token in memory, refresh token per app. */
export const APP = typeof __PULSE_APP__ !== 'undefined' ? __PULSE_APP__ : 'user';
export const VERSION = typeof __PULSE_VERSION__ !== 'undefined' ? __PULSE_VERSION__ : '1.0.0';
export const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/$/, '');

const RT_KEY = `isteer.pulse.${APP}.rt`;
let accessToken = null;
let refreshing = null;
let onSessionEnd = () => {};

const store = {
  get() { try { return localStorage.getItem(RT_KEY); } catch { return null; } },
  set(v) { try { localStorage.setItem(RT_KEY, v); } catch { /* private mode */ } },
  clear() { try { localStorage.removeItem(RT_KEY); } catch { /* ignore */ } }
};

export const tokens = {
  get access() { return accessToken; },
  get refresh() { return store.get(); },
  set(access, refresh) { accessToken = access || null; if (refresh) store.set(refresh); },
  clear() { accessToken = null; store.clear(); }
};
export function onSessionExpired(fn) { onSessionEnd = fn; }

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

const url = (path) => API_ORIGIN + '/api' + path;
const safeJson = (t) => { try { return JSON.parse(t); } catch { return { message: t }; } };

async function refreshAccess() {
  const rt = tokens.refresh;
  if (!rt) throw new ApiError(401, 'Not signed in');
  if (!refreshing) {
    refreshing = fetch(url('/auth/refresh'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt })
    }).then(async (r) => {
      if (r.status === 401 || r.status === 400) { tokens.clear(); onSessionEnd(); throw new ApiError(401, 'Please sign in again.'); }
      if (!r.ok) throw new ApiError(r.status, 'The server is waking up. Please try again in a moment.');
      const data = await r.json();
      tokens.set(data.accessToken, data.refreshToken);
      return data;
    }).finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function ensureAccess() {
  if (!accessToken && tokens.refresh) await refreshAccess();
  return accessToken;
}

async function raw(path, { method = 'GET', body, auth = true, signal } = {}) {
  const go = () => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return fetch(url(path), { method, headers, signal, body: body !== undefined ? JSON.stringify(body) : undefined });
  };
  if (auth && !accessToken && tokens.refresh) await refreshAccess();
  let res;
  try { res = await go(); }
  catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, navigator.onLine ? 'Can\u2019t reach the server. It may be waking up \u2013 try again in a few seconds.' : 'You are offline.');
  }
  if (res.status === 401 && auth && tokens.refresh) { await refreshAccess(); res = await go(); }
  return res;
}

export async function api(path, opts = {}) {
  const res = await raw(path, opts);
  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.message || 'Something went wrong. Please try again.', data);
  return data;
}

/** Downloads a file from the API (sends the sign-in token, unlike a plain link). */
export async function download(path, fallbackName) {
  const res = await raw(path);
  if (!res.ok) throw new ApiError(res.status, 'Download failed.');
  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') || '';
  const name = /filename="([^"]+)"/.exec(cd)?.[1] || fallbackName;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/** Wakes the free server early (first request after a quiet period can take up to a minute). */
export function warmUp() { fetch(API_ORIGIN + '/actuator/health').catch(() => {}); }
