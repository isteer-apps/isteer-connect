import { API_ORIGIN } from '../config/brand';

const RT_KEY = 'isteer.rt';
let accessToken = null;
let refreshing = null;
let onSessionEnd = () => {};

export const tokens = {
  get access() { return accessToken; },
  set(access, refresh) {
    accessToken = access || null;
    if (refresh) localStorage.setItem(RT_KEY, refresh);
  },
  clear() { accessToken = null; localStorage.removeItem(RT_KEY); },
  get refresh() { return localStorage.getItem(RT_KEY); }
};
export function onSessionExpired(fn) { onSessionEnd = fn; }

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export const url = (path) => (path.startsWith('http') ? path : API_ORIGIN + path);
export const fileUrl = (path) => (!path ? null : path.startsWith('http') || path.startsWith('blob:') ? path : API_ORIGIN + path);

async function refreshAccess() {
  const rt = tokens.refresh;
  if (!rt) throw new ApiError(401, 'Not signed in');
  if (!refreshing) {
    refreshing = fetch(url('/api/auth/refresh'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt })
    }).then(async (r) => {
      if (!r.ok) { tokens.clear(); onSessionEnd(); throw new ApiError(401, 'Session expired'); }
      const data = await r.json();
      tokens.set(data.accessToken, data.refreshToken);
      return data;
    }).finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function api(path, { method = 'GET', body, form, auth = true, signal } = {}) {
  const doFetch = async () => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return fetch(url('/api' + path), {
      method, headers, signal,
      body: form || (body !== undefined ? JSON.stringify(body) : undefined)
    });
  };
  if (auth && !accessToken && tokens.refresh) await refreshAccess();
  let res = await doFetch();
  if (res.status === 401 && auth && tokens.refresh) {
    await refreshAccess();
    res = await doFetch();
  }
  if (res.status === 204) return null;
  const text = await res.text();
  const data = text ? safeJson(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.message || 'Something went wrong. Please try again.', data);
  return data;
}
function safeJson(t) { try { return JSON.parse(t); } catch { return { message: t }; } }

export async function ensureAccess() {
  if (!accessToken && tokens.refresh) await refreshAccess();
  return accessToken;
}

// Upload with progress (fetch has no upload progress, so XHR here).
export function uploadFile(file, purpose = 'post', onProgress) {
  return new Promise(async (resolve, reject) => {
    try { await ensureAccess(); } catch (e) { reject(e); return; }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url('/api/media'));
    if (accessToken) xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      const data = safeJson(xhr.responseText || '{}');
      if (xhr.status >= 200 && xhr.status < 300) resolve(data); else reject(new ApiError(xhr.status, data?.message || 'Upload failed'));
    };
    xhr.onerror = () => reject(new ApiError(0, 'Network error during upload'));
    const fd = new FormData();
    fd.append('file', file);
    fd.append('purpose', purpose);
    xhr.send(fd);
  });
}
