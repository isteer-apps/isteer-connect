import { Client } from '@stomp/stompjs';
import { ensureAccess } from './client';
import { WS_URL, API_ORIGIN } from '../config/brand';

let client = null;
let connected = false;
const subs = new Map(); // destination -> Set(handler)
const active = new Map(); // destination -> stomp subscription

function wsUrl() {
  if (WS_URL) return WS_URL;
  const base = API_ORIGIN || window.location.origin;
  return base.replace(/^http/, 'ws') + '/ws';
}

function attach(dest) {
  if (!client || !connected || active.has(dest)) return;
  active.set(dest, client.subscribe(dest, (frame) => {
    let payload; try { payload = JSON.parse(frame.body); } catch { payload = frame.body; }
    subs.get(dest)?.forEach((fn) => fn(payload));
  }));
}

export function startRealtime() {
  if (client) return;
  client = new Client({
    brokerURL: wsUrl(),
    reconnectDelay: 3000,
    heartbeatIncoming: 20000,
    heartbeatOutgoing: 20000,
    beforeConnect: async () => {
      const token = await ensureAccess().catch(() => null);
      client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
    },
    onConnect: () => { connected = true; active.clear(); for (const d of subs.keys()) attach(d); },
    onWebSocketClose: () => { connected = false; active.clear(); },
    onStompError: () => { connected = false; }
  });
  client.activate();
}

export function stopRealtime() {
  client?.deactivate(); client = null; connected = false; active.clear();
}

export function subscribe(dest, handler) {
  if (!subs.has(dest)) subs.set(dest, new Set());
  subs.get(dest).add(handler);
  attach(dest);
  return () => {
    const set = subs.get(dest); set?.delete(handler);
    if (set && set.size === 0) { subs.delete(dest); active.get(dest)?.unsubscribe(); active.delete(dest); }
  };
}

export function publish(dest, body) {
  if (client && connected) client.publish({ destination: dest, body: JSON.stringify(body || {}) });
}
