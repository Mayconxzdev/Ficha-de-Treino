/** Persistent origin storage reduces browser quota eviction, not device loss. */
export type PersistenceResult='granted'|'denied'|'unsupported';
type API={persisted?:()=>Promise<boolean>;persist?:()=>Promise<boolean>};
export async function requestBrowserStoragePersistence(adapter?:API|null):Promise<PersistenceResult>{
 const service=adapter===undefined?(typeof navigator==='undefined'?null:navigator.storage):adapter;
 if(!service?.persisted||!service.persist)return 'unsupported';
 try{
  if(await service.persisted())return 'granted';
  return await service.persist()?'granted':'denied';
 }catch{return 'unsupported';}
}
