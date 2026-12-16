/* iSteer service worker: offline app shell, media caching and web push. */
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { clientsClaim } from 'workbox-core';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// Single-page app: every navigation serves index.html (except the API).
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), {
  denylist: [/^\/api\//, /^\/ws/, /^\/files\//]
}));

// Uploaded images: cache-first so feeds and profiles load instantly offline.
registerRoute(
  ({ request, url }) => request.destination === 'image' && !url.pathname.startsWith('/api/'),
  new CacheFirst({
    cacheName: 'isteer-images',
    plugins: [new ExpirationPlugin({ maxEntries: 400, maxAgeSeconds: 30 * 24 * 3600 })]
  })
);

// Read-only API calls: show the last good copy when offline.
registerRoute(
  ({ url, request }) => url.pathname.startsWith('/api/') && request.method === 'GET'
    && !url.pathname.startsWith('/api/auth/'),
  new NetworkFirst({
    cacheName: 'isteer-api',
    networkTimeoutSeconds: 6,
    plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 3 * 24 * 3600 })]
  })
);

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'iSteer', body: event.data?.text() }; }
  const title = data.title || 'iSteer';
  const options = {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-mono.png',
    image: data.image || undefined,
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: data.url || '/' }
  };
  event.waitUntil((async () => {
    await self.registration.showNotification(title, options);
    if ('setAppBadge' in self.navigator && typeof data.badgeCount === 'number') {
      try { await self.navigator.setAppBadge(data.badgeCount); } catch { /* not supported */ }
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of all) {
      if (client.url.startsWith(self.location.origin)) {
        await client.focus();
        client.postMessage({ type: 'navigate', url: target });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
