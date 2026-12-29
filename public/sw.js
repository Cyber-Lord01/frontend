// TREND lightweight PWA Service Worker (network-first + Web Push)
const CACHE_NAME = 'trend-pwa-v7';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'TREND',
    body: 'You have a new update on TREND.',
    url: '/',
    tag: 'trend-update',
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        data = { ...data, ...parsed };
      }
    }
  } catch {
    if (event.data) data.body = event.data.text();
  }
  const safeUrl = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/';
  const options = {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.tag || 'trend-update',
    renotify: true,
    vibrate: [150, 75, 150],
    timestamp: Date.now(),
    data: { url: safeUrl },
  };
  event.waitUntil(self.registration.showNotification(data.title || 'TREND', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/';
  const targetUrl = typeof rawUrl === 'string' && rawUrl.startsWith('/') ? rawUrl : '/';
  const absoluteTarget = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url && client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus().then((focused) => {
            if (focused && 'navigate' in focused && focused.url !== absoluteTarget) {
              return focused.navigate(absoluteTarget).catch(() => focused);
            }
            return focused;
          });
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(absoluteTarget);
    })
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        client.postMessage({ type: 'TREND_PUSH_SUBSCRIPTION_CHANGED' });
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Never intercept non-GET or cross-origin API calls
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first so users always get the latest deployment immediately
  event.respondWith(
    fetch(req, req.mode === 'navigate' ? { cache: 'no-cache' } : undefined).catch(() => caches.match(req))
  );
});
