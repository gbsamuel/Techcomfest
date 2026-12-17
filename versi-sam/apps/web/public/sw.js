// Service Worker dasar untuk PWA Narik Waras (Tahap 1).
// Dukungan Web Push akan ditambahkan pada Tahap 8.

const CACHE_NAME = 'narik-waras-shell-v1';
const APP_SHELL = ['/', '/masuk', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;

  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});

// Web Push: peringatan narik (hanya memberi tahu, tanpa tombol aksi — dokumen bagian 8).
self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let data = {};
      try {
        data = event.data ? event.data.json() : {};
      } catch {
        data = { body: event.data ? event.data.text() : '' };
      }
      // Abaikan push dari sesi narik lama (mis. sudah tekan Ulang, istirahat, atau pulang).
      if (data.mulai) {
        const c = await caches.open('nw-state');
        const r = await c.match('/__nw/narik-mulai');
        const aktif = r ? await r.text() : null;
        if (aktif !== String(data.mulai)) return;
      }
      await self.registration.showNotification(data.title || 'Narik Waras', {
        body: data.body || '',
        icon: '/icons/icon-192.svg',
        badge: '/icons/icon-192.svg',
        tag: 'narik-peringatan',
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: '/narik' },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/narik';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
