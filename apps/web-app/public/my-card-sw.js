// OneBridge My Card Scoped Service Worker
// Scope: /my-card/

const SHELL_CACHE = 'my-card-shell-v1';
const IMAGE_CACHE = 'my-card-images-v1';
const MAX_CACHED_IMAGES = 60;

const PRECACHE_URLS = [
  '/my-card',
  '/my-card-manifest.json',
];

// Helper: Trim cache to max items (LRU)
async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    await cache.delete(keys[0]);
    await trimCache(cacheName, maxItems);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => {
      return cache.addAll(PRECACHE_URLS).catch(() => {
        // Tolerant if offline during install
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== SHELL_CACHE && key !== IMAGE_CACHE) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Network-only for all mutations, API endpoints, auth, and analytics
  if (
    event.request.method !== 'GET' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/leads') ||
    url.pathname.startsWith('/analytics') ||
    url.pathname.startsWith('/auth')
  ) {
    return;
  }

  // Only intercept /my-card scope, fonts, or assets requested by /my-card
  const isMyCardScope = url.pathname.startsWith('/my-card');
  const isStaticAsset =
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/fonts/');
  const isImage = event.request.destination === 'image';

  if (!isMyCardScope && !isStaticAsset && !isImage) {
    return;
  }

  // Handle images with Cache-First + LRU (limit 60)
  if (isImage) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        const cachedResponse = await cache.match(event.request);
        if (cachedResponse) return cachedResponse;

        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse.ok) {
            cache.put(event.request, networkResponse.clone());
            trimCache(IMAGE_CACHE, MAX_CACHED_IMAGES);
          }
          return networkResponse;
        } catch {
          return cachedResponse || Response.error();
        }
      })
    );
    return;
  }

  // Handle HTML navigation to /my-card with Network-First, Cache fallback
  if (event.request.mode === 'navigate' && isMyCardScope) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request).then((matched) => {
            return matched || caches.match('/my-card');
          });
        })
    );
    return;
  }

  // Stale-While-Revalidate for JS/CSS and static assets
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse.ok) {
          caches.open(SHELL_CACHE).then((cache) => cache.put(event.request, networkResponse.clone()));
        }
        return networkResponse;
      }).catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

// Statutory Security Wipe & Skip Waiting listeners
self.addEventListener('message', async (event) => {
  if (!event.data) return;

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data.type === 'SECURITY_WIPE') {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    const allClients = await self.clients.matchAll({ includeUncontrolled: true });
    for (const client of allClients) {
      client.postMessage({ type: 'SECURITY_WIPE_COMPLETE' });
    }
  }
});

// Web Push Notifications
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = { title: 'OneBridge My Card', body: 'New lead or card update' };
  try {
    payload = event.data.json();
  } catch {
    payload.body = event.data.text();
  }

  const options = {
    body: payload.body,
    icon: payload.icon || '/icons/icon-192.png',
    badge: '/icons/badge.png',
    vibrate: [100, 50, 100],
    data: {
      url: payload.url || '/my-card',
    },
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/my-card';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(targetUrl) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
