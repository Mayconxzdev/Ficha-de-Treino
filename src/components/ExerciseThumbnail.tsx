import {useEffect,useRef,useState} from 'react';
import {Dumbbell} from 'lucide-react';
import {gymGifPosterUrl} from '../data/gymGifCatalog';
import {remoteFallbackForLocalPhoto} from '../data/exerciseCatalog';

export function ExerciseThumbnail({photo,gif,illustration}:{photo?:string|null;gif?:string|null;illustration?:string|null}){
  const host=useRef<HTMLSpanElement>(null);
  const [visible,setVisible]=useState(false);
  const [failed,setFailed]=useState<string[]>([]);
  const [loadedSrc,setLoadedSrc]=useState<string|null>(null);
  const [poster,setPoster]=useState<{url:string;src:string}|null>(null);
  useEffect(()=>{
    const node=host.current;if(!node)return;
    if(!('IntersectionObserver'in window)){setVisible(true);return}
    const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){setVisible(true);observer.disconnect()}},{rootMargin:'80px'});
    observer.observe(node);return()=>observer.disconnect();
  },[]);
  const local=gymGifPosterUrl(gif);
  const remote=photo?remoteFallbackForLocalPhoto(photo):null;
  const photoSrc=photo&&!failed.includes(photo)?photo:remote&&!failed.includes(remote)?remote:null;
  const useGif=visible&&gif&&!photoSrc&&(!local||failed.includes(local))&&(!illustration||failed.includes(illustration));
  useEffect(()=>{
    if(!useGif||!gif)return;
    let live=true;
    void import('../utils/gymGifFrames').then(m=>m.gymGifPoster(gif)).then(src=>{if(live)setPoster({url:gif,src})}).catch(()=>{});
    return()=>{live=false};
  },[useGif,gif]);
  const src=photoSrc??(local&&!failed.includes(local)?local:illustration&&!failed.includes(illustration)?illustration:poster?.url===gif?poster?.src:undefined);
  const loaded=Boolean(src&&loadedSrc===src);
  return <span ref={host} className="relative w-full h-full grid place-items-center overflow-hidden" aria-hidden="true">
    {!loaded&&<Dumbbell className="w-4 h-4 text-neutral-400 dark:text-neutral-500"/>}
    {src&&<img src={src} alt="" loading="lazy" crossOrigin="anonymous" referrerPolicy="no-referrer" onLoad={()=>setLoadedSrc(src)} onError={()=>setFailed(v=>[...v,src])} className={`w-full h-full object-contain transition-opacity duration-150 ${loaded?'opacity-100':'opacity-0 absolute inset-0'}`}/>}
  </span>;
}
