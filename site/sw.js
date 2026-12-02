// Офлайн-работа: файлы кешируются при установке. При запуске показывается
// сохранённая версия, а свежая подгружается в фоне и появится при следующем открытии.
// Меняя файлы сайта, увеличивайте номер версии, чтобы телефоны точно обновились.
const CACHE = 'ezh-v3';
const FILES = [
  './',
  './index.html',
  './style.css',
  './fonts.css',
  './app.js',
  './i18n.js',
  './config.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './fonts/golos-text-cyrillic-400-normal.woff2',
  './fonts/golos-text-cyrillic-500-normal.woff2',
  './fonts/golos-text-cyrillic-700-normal.woff2',
  './fonts/golos-text-cyrillic-800-normal.woff2',
  './fonts/golos-text-latin-400-normal.woff2',
  './fonts/golos-text-latin-500-normal.woff2',
  './fonts/golos-text-latin-700-normal.woff2',
  './fonts/golos-text-latin-800-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // Удаляем свои старые кеши и кеши прежних версий сайта (workbox-…).
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('ezh-') || k.startsWith('workbox-')) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = (await cache.match(request, { ignoreSearch: true })) ||
        (request.mode === 'navigate' ? await cache.match('./index.html') : undefined);
      const fresh = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached || fresh;
    }),
  );
});
