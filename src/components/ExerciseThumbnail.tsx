import {useEffect,useRef,useState} from 'react';
import {Dumbbell} from 'lucide-react';
import {gymGifPosterUrl} from '../data/gymGifCatalog';

export function ExerciseThumbnail({photo,gif,illustration}:{photo?:string|null;gif?:string|null;illustration?:string|null}){
  const host=useRef<HTMLSpanElement>(null);
  const [visible,setVisible]=useState(false);
  const [failed,setFailed]=useState<string[]>([]);
  const [poster,setPoster]=useState<{url:string;src:string}|null>(null);
  useEffect(()=>{
    const node=host.current;if(!node)return;
    if(!('IntersectionObserver'in window)){setVisible(true);return}
    const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){setVisible(true);observer.disconnect()}},{rootMargin:'80px'});
    observer.observe(node);return()=>observer.disconnect();
  },[]);
  const local=gymGifPosterUrl(gif);
  const useGif=visible&&gif&&(!photo||failed.includes(photo))&&(!local||failed.includes(local))&&(!illustration||failed.includes(illustration));
  useEffect(()=>{
    if(!useGif||!gif)return;
    let live=true;
    void import('../utils/gymGifFrames').then(m=>m.gymGifPoster(gif)).then(src=>{if(live)setPoster({url:gif,src})}).catch(()=>{});
    return()=>{live=false};
  },[useGif,gif]);
  const src=photo&&!failed.includes(photo)?photo:local&&!failed.includes(local)?local:illustration&&!failed.includes(illustration)?illustration:poster?.url===gif?poster?.src:undefined;
  return <span ref={host} className="w-full h-full grid place-items-center" aria-hidden="true">{src?<img src={src} alt="" loading="lazy" crossOrigin="anonymous" referrerPolicy="no-referrer" onError={()=>setFailed(v=>[...v,src])} className="w-full h-full object-contain"/>:<Dumbbell className="w-4 h-4 text-neutral-400"/>}</span>;
}
