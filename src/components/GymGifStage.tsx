import { useEffect, useState } from 'react';
import { Maximize2, Play, Pause } from 'lucide-react';
interface Props { url:string; name:string; onUnavailable:()=>void; onExpand?:()=>void; }
export function GymGifStage({url,name,onUnavailable,onExpand}:Props){
  const [playing,setPlaying]=useState(()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [ready,setReady]=useState(false);
  const [visible,setVisible]=useState(!document.hidden);
  useEffect(()=>{const update=()=>setVisible(!document.hidden);document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update)},[]);
  useEffect(()=>{if(!playing||!visible||ready)return;const timer=window.setTimeout(onUnavailable,20000);return()=>clearTimeout(timer)},[url,playing,visible,ready,onUnavailable]);
  return <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white border border-neutral-200 dark:border-neutral-700" data-testid="gym-gif-stage" data-ready={ready}>
    {playing&&visible?<img src={url} alt={`Demonstração anatômica de ${name}`} referrerPolicy="no-referrer" draggable={false} onLoad={()=>setReady(true)} onError={onUnavailable} className="w-full h-full object-contain pb-9"/>:<button type="button" onClick={()=>setPlaying(true)} className="absolute inset-0 grid place-items-center bg-neutral-100 text-neutral-700"><span className="inline-flex gap-2 items-center"><Play size={18}/>Reproduzir animação</span></button>}
    {playing&&visible&&!ready&&<p className="absolute top-3 left-3 rounded bg-black/70 text-white text-xs px-2 py-1">Carregando animação…</p>}
    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/75 px-3 py-2 text-white text-xs">
      <span>Animação contínua</span><div className="flex items-center gap-2">
      <button type="button" onClick={()=>{setReady(false);setPlaying(v=>!v)}} aria-label={playing?'Pausar animação':'Reproduzir animação'} className="p-1">{playing?<Pause size={16}/>:<Play size={16}/>}</button>
      {onExpand&&<button type="button" onClick={onExpand} aria-label="Ampliar animação" className="p-1"><Maximize2 size={16}/></button>}
      </div>
    </div>
  </div>;
}
