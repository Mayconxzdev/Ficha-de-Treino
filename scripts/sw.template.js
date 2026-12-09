/* Generated on build. Only static, same-origin app assets. NEVER cache credentials, Supabase or user data. */
const CACHE_PREFIX = 'ficha-treino-shell-';
const CACHE = CACHE_PREFIX + '__CACHE_VERSION__';
const PRECACHE = __PRECACHE_URLS__;
const ON_DEMAND = __ON_DEMAND_URLS__;

// Version-pinned public demonstrations only. Separate cache survives app shell upgrades.
const MEDIA_CACHE = 'treinoficha-public-media-v1';
const MEDIA_LIMIT = 400;
const mediaHosts = [
 ['https://cdn.jsdelivr.net','/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/', /^[a-z0-9-]+\/[a-z0-9-]+\.gif$/],
 ['https://raw.githubusercontent.com','/yuhonas/free-exercise-db/1932bd844ae839ec2d9bcdc95be43f49636ee0d4/exercises/', /^[A-Za-z0-9_./-]+\.(jpg|jpeg|png)$/i],
];
function publicMedia(url) {
 if(url.search||url.hash||url.pathname.includes('..'))return false;
 if(url.origin===self.location.origin)return /^\/demonstracoes\/(?:animation-v1\/[a-z0-9-]+\/[a-z0-9-]+(?:-still)?\.webp|secondary-v2\/[a-z0-9-]+\.(?:mp4|jpg))$/.test(url.pathname);
 return mediaHosts.some(([origin,prefix,pattern])=>url.origin===origin&&url.pathname.startsWith(prefix)&&pattern.test(url.pathname.slice(prefix.length)));
}
async function serveMedia(url) {
 const cache=await caches.open(MEDIA_CACHE);
 const canonical=new Request(url.href,{mode:url.origin===self.location.origin?'same-origin':'cors',credentials:'omit',referrerPolicy:'no-referrer'});
 const cached=await cache.match(canonical);
 if(cached)return cached;
 const response=await fetch(canonical);
 const type=response.headers.get('content-type')||'';
 if(response.ok&&(type.startsWith('image/')||type.startsWith('video/'))){
  const size=Number(response.headers.get('content-length')||0);
  if(size<=12*1024*1024){
   try{await cache.put(canonical,response.clone());const keys=await cache.keys();for(const old of keys.slice(0,Math.max(0,keys.length-MEDIA_LIMIT)))await cache.delete(old)}catch{/* quota: online response remains usable */}
  }
 }
 return response;
}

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
  // Public media never accesses Supabase, credentials, or arbitrary external URLs.
  if(publicMedia(url)&&!request.headers.has('range')&&(request.mode==='cors'||url.origin===self.location.origin)){event.respondWith(serveMedia(url));return;}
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