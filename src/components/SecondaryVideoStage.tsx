import {demoAutoplayEnabled} from '../utils/mediaAutoplay';
import {useEffect,useRef,useState} from 'react';
import {Maximize2,Play,Pause} from 'lucide-react';

export function SecondaryVideoStage({url,name,onExpand,onUnavailable}:{url:string;name:string;onExpand?:()=>void;onUnavailable:()=>void}){
 const video=useRef<HTMLVideoElement>(null);

 const [playing,setPlaying]=useState(()=>demoAutoplayEnabled());
 const fail=useRef(onUnavailable);fail.current=onUnavailable;

 useEffect(()=>{const el=video.current;if(!el)return;const sync=()=>{if(playing&&!document.hidden)void el.play().catch(()=>setPlaying(false));else el.pause()};sync();document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync)},[playing,url]);
 return <div data-testid="secondary-video-stage" className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-900 dark:border-neutral-700">
 <video ref={video} src={url} poster={url.replace(/\.mp4$/,'-0.jpg')} muted loop playsInline autoPlay={playing} preload={playing?'auto':'metadata'} aria-label={name} onError={()=>fail.current()} className="w-full h-full object-contain pb-11"/>
 <div className="absolute bottom-0 inset-x-0 flex justify-between items-center bg-black/80 text-white px-3 py-1 text-xs"><span>Vídeo demonstrativo</span><div className="flex gap-1"><button className="min-h-10 min-w-10 grid place-items-center" type="button" aria-label={playing?'Pausar animação':'Reproduzir animação'} onClick={()=>setPlaying(p=>!p)}>{playing?<Pause size={16}/>:<Play size={16}/>}</button>{onExpand&&<button className="min-h-10 min-w-10 grid place-items-center" type="button" aria-label="Ampliar animação" onClick={onExpand}><Maximize2 size={16}/></button>}</div></div>
 </div>;
}
