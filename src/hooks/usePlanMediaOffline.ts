import {useCallback,useEffect,useRef,useState} from 'react';
import type {WorkoutPlan} from '../types/workout';
import {mediaUrlsForExercises} from '../data/exerciseDemonstrations';
type MediaStatus={state:'idle'|'loading'|'ready'|'partial'|'offline'|'unsupported';done:number;total:number};
const initial:MediaStatus={state:'idle',done:0,total:0};
const mediaCache='treinoficha-public-media-v1';
type Connection={saveData?:boolean;effectiveType?:string};
const canAuto=()=>{const c=(navigator as Navigator&{connection?:Connection}).connection;return !c?.saveData&&!['slow-2g','2g'].includes(c?.effectiveType??'')};

/** Offline readiness is computed from actual cached files, not a saved boolean. */
export function usePlanMediaOffline(plan:WorkoutPlan){
 const [status,setStatus]=useState<MediaStatus>(initial);
 const abortRef=useRef<AbortController|null>(null);
 const planRef=useRef(plan);planRef.current=plan;
 const signature=plan.splits.flatMap(s=>s.exercises).map(e=>[e.templateId,e.name,e.equipment].join('|')).join('\n');
 const prepare=useCallback(async(manual=false)=>{
  if(!('serviceWorker'in navigator)||!('caches'in window)){setStatus({...initial,state:'unsupported'});return}
  abortRef.current?.abort();const controller=new AbortController();abortRef.current=controller;
  const signal=controller.signal;
  const update=(v:MediaStatus)=>{if(!signal.aborted)setStatus(v)};
  try{
   const urls=await mediaUrlsForExercises(planRef.current.splits.flatMap(s=>s.exercises));
   if(signal.aborted)return;
   const cache=await caches.open(mediaCache);
   const pending:string[]=[];let done=0;
   for(const path of urls){
    if(signal.aborted)return;
    const url=new URL(path,location.origin).href;
    if(await cache.match(url))done++;else pending.push(url);
   }
   const total=urls.length;
   if(done===total){update({state:'ready',done,total});return}
   if(!navigator.onLine){update({state:'offline',done,total});return}
   if(!manual&&!canAuto()){update({state:'idle',done,total});return}
   // Never fetch all 1,323 animations at installation. Only media for the current workout plan.
   if(!navigator.serviceWorker.controller){update({state:'idle',done,total});return}
   if(!manual&&pending.length>180){update({state:'idle',done,total});return}
   update({state:'loading',done,total});
   let index=0;
   async function worker(){while(index<pending.length&&!signal.aborted){
    const url=pending[index++];
    try{const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(22000)]),credentials:'omit',referrerPolicy:'no-referrer'});
     if(r.ok){await r.arrayBuffer();if(await cache.match(url))done++}
    }catch{/* one missing asset does not block other demonstrations */}
    if(index%5===0||index===pending.length)update({state:'loading',done,total});
   }}
   await Promise.all([worker(),worker()]);
   // A bounded cache may evict an asset during preparation. Recount actual keys.
   let available=0;for(const path of urls)if(await cache.match(new URL(path,location.origin).href))available++;
   update({state:available===total?'ready':'partial',done:available,total});
  }catch{update({...initial,state:'partial'})}
 },[]);
 useEffect(()=>{
  if(!('serviceWorker'in navigator))return;
  const run=()=>void prepare(false);
  const timer=window.setTimeout(run,1500);
  navigator.serviceWorker.addEventListener('controllerchange',run);
  window.addEventListener('online',run);
  const markOffline=()=>void prepare(false);
  window.addEventListener('offline',markOffline);
  return()=>{window.clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',run);window.removeEventListener('online',run);window.removeEventListener('offline',markOffline);abortRef.current?.abort()};
 },[signature,prepare]);
 return {status,prepare:()=>void prepare(true)};
}
