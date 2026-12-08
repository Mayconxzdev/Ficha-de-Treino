/* Offline shell only. User history remains in localStorage / Supabase, NOT SW cache. */
const STATIC_CACHE = 'ficha-treino-static-v2';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(STATIC_CACHE).then(cache => cache.addAll(['/','/manifest.webmanifest'])));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ficha-treino-static-') && k !== STATIC_CACHE).map(k => caches.delete(k)))),
    self.clients.claim(),
  ]));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isNavigation = request.mode === 'navigate';
  const isStatic = /\.(?:js|css|png|svg|webmanifest|woff2?)$/i.test(url.pathname);
  if (!isNavigation && !isStatic) return;
  if (isNavigation) {
    event.respondWith(fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(STATIC_CACHE).then(c => c.put('/',copy)); }
      return response;
    }).catch(() => caches.match('/')));
  } else {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(STATIC_CACHE).then(c => c.put(request,copy)); }
      return response;
    })));
  }
});
