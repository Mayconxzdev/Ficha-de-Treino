import {demoAutoplayEnabled} from '../utils/mediaAutoplay';
import {useEffect,useRef,useState} from 'react';
import {Maximize2,Play,Pause,ChevronLeft,ChevronRight} from 'lucide-react';
import {optimizedAnimation} from '../data/exerciseDemonstrations';
import {gymGifPosterUrl} from '../data/gymGifCatalog';

interface Props {url:string;name:string;onUnavailable:()=>void;onExpand?:()=>void;framesMode?:boolean}
export function GymGifStage({url,name,onUnavailable,onExpand,framesMode=false}:Props){
 const [playing,setPlaying]=useState(()=>!framesMode&&demoAutoplayEnabled());
 const [loadedSrc,setLoadedSrc]=useState<string|null>(null);
 const optimized=optimizedAnimation(url);
 const [optimizedFailed,setOptimizedFailed]=useState(false);
 const [posterFailed,setPosterFailed]=useState(false);
 const poster=gymGifPosterUrl(url);
 const pausedSource=optimized&&!optimizedFailed?optimized.still:poster&&!posterFailed?poster:null;
 // Exact local poster is visible immediately while external animation loads.
 const localPoster=poster&&!posterFailed?poster:null;
 const [visible,setVisible]=useState(!document.hidden);
 const [frames,setFrames]=useState<string[]>([]);
 const [frame,setFrame]=useState(0);
 const [framesError,setFramesError]=useState(false);
 const fail=useRef(onUnavailable);fail.current=onUnavailable;
 useEffect(()=>{const update=()=>setVisible(!document.hidden);document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update)},[]);
 useEffect(()=>{
   if((!framesMode&&(playing||pausedSource))||frames.length)return;
   const controller=new AbortController();let live=true;
   setFramesError(false);
   void import('../utils/gymGifFrames').then(m=>m.decodeGymGif(url,framesMode?6:1,AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]))).then(result=>{if(live){setFrames(result);setFrame(0)}}).catch(()=>{if(live)setFramesError(true)});
   return()=>{live=false;controller.abort()};
 },[url,framesMode,playing,frames.length,pausedSource]);
 useEffect(()=>{if(!framesMode||!playing||!visible||frames.length<2)return;const t=setInterval(()=>setFrame(i=>(i+1)%frames.length),1000);return()=>clearInterval(t)},[framesMode,playing,visible,frames]);
 const native=!framesMode&&playing&&visible;
 const src=native?(optimized&&!optimizedFailed?optimized.url:url):!framesMode&&pausedSource?pausedSource:frames[frame%Math.max(1,frames.length)];
 const ready=Boolean(src&&loadedSrc===src);
 useEffect(()=>{if(ready||framesMode||!playing||!visible)return;
   // A slow CDN cannot leave the demonstration loading indefinitely.
   const t=setTimeout(()=>fail.current(),8000);return()=>clearTimeout(t)
 },[ready,framesMode,playing,visible,src]);

 const move=(step:number)=>{setPlaying(false);setFrame(i=>(i+step+frames.length)%frames.length)};
 return <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white border border-neutral-200 dark:border-neutral-700" data-testid="gym-gif-stage" data-ready={ready} data-playing={native} data-source="exercisegymgifsdb" data-frames={framesMode?frames.length:undefined}>
 {localPoster&&<img src={localPoster} alt="" aria-hidden="true" data-testid="gif-local-poster" draggable={false} onError={()=>setPosterFailed(true)} className="absolute inset-0 h-full w-full object-contain pb-12"/>}
 {src?<img src={src} alt={`Demonstração de ${name}`} crossOrigin="anonymous" referrerPolicy="no-referrer" draggable={false} onLoad={()=>setLoadedSrc(src)} onError={()=>{if(optimized&&!optimizedFailed&&!framesMode){setOptimizedFailed(true);setLoadedSrc(null)}else if(native)fail.current();else if(pausedSource===poster)setPosterFailed(true);else setFramesError(true)}} className={`relative w-full h-full object-contain pb-12 ${native&&!ready&&localPoster?'opacity-0':'opacity-100'}`}/>:!localPoster&&<div className="absolute inset-0 grid place-items-center text-center px-4 text-sm text-neutral-600">{framesError?'Não foi possível carregar as posições.':playing?'Carregando demonstração…':'Animação pausada'}</div>}
 {!ready&&native&&<div role="status" className="absolute bottom-14 left-3 rounded-lg bg-black/70 px-2.5 py-1 text-xs text-white">Carregando animação…</div>}
 {framesMode&&framesError&&<button type="button" onClick={()=>fail.current()} className="absolute top-2 right-2 rounded-lg border bg-white text-neutral-800 p-2 text-xs">Voltar à demonstração</button>}
 <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/80 px-3 py-1 text-white text-xs">
 <span>{framesMode?(frames.length? `Posição ${frame+1} de ${frames.length}`:'Posições ilustradas'):'Animação'}</span>
 <div className="flex items-center gap-1">
 {framesMode&&frames.length>1&&<button type="button" onClick={()=>move(-1)} aria-label="Posição anterior" className="min-w-10 min-h-10 grid place-items-center"><ChevronLeft size={17}/></button>}
 <button type="button" onClick={()=>setPlaying(v=>!v)} aria-label={playing?'Pausar animação':'Reproduzir animação'} className="min-w-10 min-h-10 grid place-items-center">{playing?<Pause size={16}/>:<Play size={16}/>}</button>
 {framesMode&&frames.length>1&&<button type="button" onClick={()=>move(1)} aria-label="Próxima posição" className="min-w-10 min-h-10 grid place-items-center"><ChevronRight size={17}/></button>}
 {onExpand&&<button type="button" onClick={onExpand} aria-label="Ampliar animação" className="min-w-10 min-h-10 grid place-items-center"><Maximize2 size={16}/></button>}
 </div></div></div>;
}
