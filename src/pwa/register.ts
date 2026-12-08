/** Never cache private API responses. Only a versioned public application shell is cached. */
export type PwaEvent = 'updated' | 'offline' | 'online';
const listeners = new Set<(event: PwaEvent) => void>();
let registration: ServiceWorkerRegistration | null = null;
let latestWaiting: ServiceWorker | null = null;
let initialized = false;
function notify(e: PwaEvent) { for (const l of listeners) l(e); }
export function listenPwa(listener:(e:PwaEvent)=>void) { listeners.add(listener);return ()=>{listeners.delete(listener);}; }
export function hasWaitingUpdate() { return latestWaiting !== null; }
export function acceptUpdate() { if (latestWaiting) latestWaiting.postMessage({type:'SKIP_WAITING'}); }
export function initializePwaUpdates() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('online', ()=>notify('online'));
  window.addEventListener('offline', ()=>notify('offline'));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const watch = (reg:ServiceWorkerRegistration) => {
    registration = reg;
    if (reg.waiting && navigator.serviceWorker.controller) {latestWaiting=reg.waiting;notify('updated');}
    reg.addEventListener('updatefound',()=>{
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange',()=>{
        if(installing.state==='installed' && navigator.serviceWorker.controller){latestWaiting=reg.waiting ?? installing;notify('updated');}
      });
    });
  };
  const register=()=>{
    navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'})
      .then(reg=>{watch(reg);})
      .catch(err=>{console.warn('PWA: app disponível online, cache offline indisponível',err);});
  };
  if (document.readyState==='complete') register();
  else window.addEventListener('load',register,{once:true});
  let refreshRequested=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if (refreshRequested) return;
    if (latestWaiting) {refreshRequested=true;window.location.reload();}
  });
  const check = ()=>{if(document.visibilityState==='visible') void registration?.update().catch(()=>{});};
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
}