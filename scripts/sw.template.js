/* Generated on build. Only static, same-origin app assets. NEVER cache credentials, Supabase or user data. */
const CACHE_PREFIX = 'ficha-treino-shell-';
const CACHE = CACHE_PREFIX + '__CACHE_VERSION__';
const PRECACHE = __PRECACHE_URLS__;
const ON_DEMAND = __ON_DEMAND_URLS__;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)));
  // Wait for an explicit update confirmation so exercise forms aren't interrupted.
});
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith(CACHE_PREFIX) && key !== CACHE) || key.startsWith('ficha-treino-static-')).map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => response.ok ? response : caches.match('/').then(cached => cached || response)).catch(() => caches.match('/')));
    return;
  }
  const asset = PRECACHE.includes(url.pathname) && !url.pathname.startsWith('/api/');
  if (ON_DEMAND.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const cached = await cache.match(url.pathname);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(url.pathname, response.clone());
      return response;
    }));
    return;
  }
  if (!asset) return;
  event.respondWith(caches.match(url.pathname).then(cached => cached || fetch(request)));
});