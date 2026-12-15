/* Generated on build. Only static, same-origin app assets and public demonstrations. NEVER cache credentials, Supabase or user data. */
const CACHE_PREFIX = 'ficha-treino-shell-';
const CACHE = CACHE_PREFIX + '__CACHE_VERSION__';
const PRECACHE = __PRECACHE_URLS__;
const ON_DEMAND = __ON_DEMAND_URLS__;
const MEDIA_ORIGIN = '';

// Version-pinned public demonstrations only. Separate cache survives app shell upgrades.
const MEDIA_CACHE = 'treinoficha-public-media-v1';
const MEDIA_LIMIT = 400;
const mediaHosts = [
 ['https://cdn.jsdelivr.net','/gh/JahelCuadrado/ExerciseGymGifsDB@v1.1.0/', /^[a-z0-9-]+\/[a-z0-9-]+\.gif$/],
 ['https://raw.githubusercontent.com','/yuhonas/free-exercise-db/1932bd844ae839ec2d9bcdc95be43f49636ee0d4/exercises/', /^[A-Za-z0-9_./-]+\.(jpg|jpeg|png)$/i],
 ['https://cdn.jsdelivr.net','/gh/bryllim/workout-guide@aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/', /^(manifest\.json|assets\/[a-z0-9-]+\/frame-[123]\.svg)$/],
];
const LOCAL_DEMO_PATH = /^\/demonstracoes\/(?:animation-v1\/[a-z0-9-]+\/[a-z0-9-]+(?:-still)?\.webp|gif-v1\/[a-z0-9-]+\/[a-z0-9-]+\.webp|stages-v1\/[a-z0-9-]+\/[a-z0-9-]+(?:-[01]|-still)\.webp|photo-v1\/[A-Za-z0-9_-]+\/[0-9]+\.webp|anatomical-v1\/(?:manifest\.json|assets\/[a-z0-9-]+\/frame-[123]\.svg)|manual-v1\/[a-z0-9-]+-[012]\.svg|secondary-v2\/[a-z0-9-]+\.(?:mp4|jpg))$/;
function publicMedia(url) {
 if(url.search||url.hash||url.pathname.includes('..'))return false;
 if(url.origin===self.location.origin || (MEDIA_ORIGIN && url.origin===MEDIA_ORIGIN))return LOCAL_DEMO_PATH.test(url.pathname);
 return mediaHosts.some(([origin,prefix,pattern])=>url.origin===origin&&url.pathname.startsWith(prefix)&&pattern.test(url.pathname.slice(prefix.length)));
}
const MAX_MEDIA_BYTES=12*1024*1024;
function mediaContentType(url,response) {
 const type=(response.headers.get('content-type')||'').toLowerCase();
 if(url.pathname.endsWith('/manifest.json'))return type.startsWith('application/json');
 if(url.pathname.endsWith('.mp4'))return type.startsWith('video/mp4');
 return type.startsWith('image/');
}
// Native HTML video requests byte ranges. Reuse a full cached response offline,
// never store a partial response as if it were a complete file.
async function mediaRange(response,range) {
 const bytes=await response.arrayBuffer();
 const size=bytes.byteLength;
 const match=/^bytes=(\d*)-(\d*)$/.exec(range);
 const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size,'Accept-Ranges':'bytes'}});
 if(!match||(!match[1]&&!match[2])||!size)return invalid();
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 const end=match[1]?(match[2]?Math.min(size-1,Number(match[2])):size-1):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return invalid();
 const headers=new Headers(response.headers);
 headers.delete('content-encoding');headers.delete('transfer-encoding');
 headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);
 headers.set('Content-Length',String(end-start+1));headers.set('Accept-Ranges','bytes');
 return new Response(bytes.slice(start,end+1),{status:206,headers});
}
async function serveMedia(url,request) {
 const cache=await caches.open(MEDIA_CACHE);
 const canonical=new Request(url.href,{mode:url.origin===self.location.origin?'same-origin':'cors',credentials:'omit',referrerPolicy:'no-referrer'});
 const cached=await cache.match(canonical);
 const range=request.headers.get('range');
 if(cached&&cached.status===200)return range?mediaRange(cached,range):cached;
 // Stream an uncached video; offline preparation fetches the full response separately.
 if(range)return fetch(new Request(canonical,{headers:{Range:range}}));
 const response=await fetch(canonical);
 if(response.status===200&&mediaContentType(url,response)){
  const size=Number(response.headers.get('content-length')||0);
  if(Number.isFinite(size)&&size<=MAX_MEDIA_BYTES){
   try{
    // Unknown Content-Length must not bypass the actual size limit.
    if(!size){
     const blob=await response.clone().blob();
     if(blob.size>MAX_MEDIA_BYTES)return response;
    }
    await cache.put(canonical,response.clone());
    const keys=await cache.keys();for(const old of keys.slice(0,Math.max(0,keys.length-MEDIA_LIMIT)))await cache.delete(old)
   }catch{/* quota: online response remains usable */}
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
  if(publicMedia(url)&&(request.mode==='cors'||url.origin===self.location.origin)){event.respondWith(serveMedia(url,request));return;}
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => response.ok ? response : caches.match('/').then(cached => cached || response)).catch(() => caches.match('/')));
    return;
  }
  const asset = PRECACHE.includes(url.pathname) && !url.pathname.startsWith('/api/');
  if (ON_DEMAND.includes(url.pathname) || (url.pathname.startsWith('/assets/') && /\.(?:js|mjs|css)$/.test(url.pathname))) {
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
