import {useEffect,useState} from 'react';
import {loadExtendedCatalog} from '../data/extendedCatalog';
import {loadGymGifCatalog} from '../data/gymGifCatalog';

/** Shared promise caches keep initial workout rendering fast and refresh saved exercise IDs
 * when the corresponding local index becomes available. */
export function useCatalogReady(templateId?:string,all=false){
  const [version,setVersion]=useState(0);
  useEffect(()=>{
    if(!all&&!templateId?.startsWith('open:')&&!templateId?.startsWith('gymgif:'))return;
    let live=true;
    const load=all||templateId?.startsWith('open:')?loadExtendedCatalog:loadGymGifCatalog;
    void load().then(()=>{if(live)setVersion(v=>v+1)}).catch(()=>{});
    return()=>{live=false};
  },[templateId,all]);
  return version;
}
