import type {DiaryDocument} from '../types/diary';
import {DIARY_STORAGE_KEY,isDiaryDocument} from '../utils/diary';
import {isLocallyDeleted,userStorageKey} from './scopedStorage';

export const LOCAL_SNAPSHOT_KEY='ficha_diary_snapshot_v10';
const DB='treinoficha-local-v10',STORE='diaries',HISTORY='recovery-snapshots';
const MAX_RECOVERY_SNAPSHOTS=21;
const LOCAL_STORAGE_MAX_CHARS = 3_500_000;
export interface LocalDiaryRecord {version:1;savedAt:number;diary:DiaryDocument}
const utcDay=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const checkpointKey=(uid:string,time:number)=>uid+':'+String(time).padStart(16,'0');
const checkpointRange=(uid:string)=>IDBKeyRange.bound(uid+':',uid+':\uffff');
function loadFields(doc:DiaryDocument):number {
  return Object.values(doc.progress).reduce((n,progress)=>n+Number(Boolean(progress.weightKg))+
    (progress.setEntries??[]).filter(set=>Boolean(set.loadKg||set.actualReps||set.durationSeconds||set.notes)).length,0);
}
/** Keep a previous snapshot on day change, plan change or suspicious loss of data.
 * Retention is local to this origin/device and is not a replacement for an encrypted backup. */
export function shouldPreservePreviousSnapshot(old:LocalDiaryRecord,next:LocalDiaryRecord):boolean {
  if(!validRecord(old)||!validRecord(next)||old.savedAt>=next.savedAt)return false;
  return utcDay(old.savedAt)!==utcDay(next.savedAt) ||
    old.diary.plan.id!==next.diary.plan.id ||
    old.diary.sessions.length>next.diary.sessions.length ||
    old.diary.archivedPlans.length>next.diary.archivedPlans.length ||
    loadFields(old.diary)>loadFields(next.diary);
}
export function validRecord(value:unknown):value is LocalDiaryRecord{
 if(!value||typeof value!=='object')return false;
 const v=value as Partial<LocalDiaryRecord>;
 return v.version===1&&typeof v.savedAt==='number'&&Number.isFinite(v.savedAt)&&v.savedAt>=0&&isDiaryDocument(v.diary)&&typeof v.diary.activeSplitId==='string';
}
export function newestRecord(local:unknown,db:unknown):LocalDiaryRecord|null {
 const a=validRecord(local)?local:null,b=validRecord(db)?db:null;
 if(!a)return b;
 if(!b)return a;
 return a.savedAt>=b.savedAt?a:b;
}
function readJSON(key:string):unknown{
 try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}
}
let cachedDbPromise:Promise<IDBDatabase>|null=null;
function openDb():Promise<IDBDatabase>{
 if(cachedDbPromise)return cachedDbPromise;
 cachedDbPromise=new Promise<IDBDatabase>((resolve,reject)=>{
  if(!globalThis.indexedDB){cachedDbPromise=null;reject(new Error('IndexedDB indisponível'));return;}
  const request=indexedDB.open(DB,2);
  let settled=false;
  request.onupgradeneeded=()=>{
    if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);
    if(!request.result.objectStoreNames.contains(HISTORY))request.result.createObjectStore(HISTORY);
  };
  request.onblocked=()=>{settled=true;cachedDbPromise=null;reject(new Error('Banco local bloqueado por outra aba'));};
  request.onerror=()=>{settled=true;cachedDbPromise=null;reject(request.error);};
  request.onsuccess=()=>{
   const db=request.result;
   if(settled){db.close();return;}
   settled=true;
   db.onversionchange=()=>{cachedDbPromise=null;db.close();};
   db.onclose=()=>{cachedDbPromise=null;};
   resolve(db);
  };
 });
 return cachedDbPromise;
}
async function readDb(userId:string):Promise<unknown>{
 const db=await openDb();
 return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readonly');
  const req=tx.objectStore(STORE).get(userId);
  let value:unknown;req.onsuccess=()=>{value=req.result;};
  tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
async function writeDb(userId:string,record:LocalDiaryRecord):Promise<boolean>{
 const db=await openDb();
 return await new Promise((resolve,reject)=>{
  // The live checkpoint and the recovery snapshot share one IndexedDB transaction.
  const tx=db.transaction([STORE,HISTORY],'readwrite');
  const store=tx.objectStore(STORE),history=tx.objectStore(HISTORY);
  const req=store.get(userId);let wrote=false;
  req.onsuccess=()=>{
   if(isLocallyDeleted(userId)){tx.abort();return;}
   const old=req.result;
   if(!validRecord(old)||old.savedAt<=record.savedAt){
    if(validRecord(old)&&shouldPreservePreviousSnapshot(old,record)){
      history.put(old,checkpointKey(userId,old.savedAt));
      const keys=history.getAllKeys(checkpointRange(userId));
      keys.onsuccess=()=>{
        const extra=keys.result.length-MAX_RECOVERY_SNAPSHOTS;
        for(let i=0;i<extra;i++)history.delete(keys.result[i]);
      };
    }
    store.put(record,userId);wrote=true;
   }
  };
  tx.oncomplete=()=>resolve(wrote);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
/** Read-only local recovery points, scoped to the currently authenticated account. */
export async function listLocalDiaryRecovery(userId:string):Promise<LocalDiaryRecord[]>{
 userStorageKey(userId,'validate');
 if(isLocallyDeleted(userId))return [];
 const db=await openDb();
 return await new Promise((resolve,reject)=>{
  const tx=db.transaction(HISTORY,'readonly');
  const req=tx.objectStore(HISTORY).getAll(checkpointRange(userId));
  let copies:LocalDiaryRecord[]=[];
  req.onsuccess=()=>{copies=req.result.filter(validRecord).sort((a,b)=>b.savedAt-a.savedAt).slice(0,MAX_RECOVERY_SNAPSHOTS);};
  tx.oncomplete=()=>resolve(isLocallyDeleted(userId)?[]:copies);
  tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
/** Load before mounting App so sync never mistakes an unhydrated device for a blank diary. */
export async function loadLocalDiary(userId:string):Promise<LocalDiaryRecord|null>{
 const key=userStorageKey(userId,LOCAL_SNAPSHOT_KEY);
 if(isLocallyDeleted(userId))return null;
 const local=readJSON(key);
 const db=await readDb(userId).catch(()=>{cachedDbPromise=null;return null;});
 if(isLocallyDeleted(userId))return null;
 // Re-read after the asynchronous operation: another tab may have committed.
 const latest=newestRecord(newestRecord(local,readJSON(key)),db);
 if(latest)return latest;
 const legacy=readJSON(userStorageKey(userId,DIARY_STORAGE_KEY));
 return isDiaryDocument(legacy)&&typeof legacy.activeSplitId==='string'?{version:1,savedAt:0,diary:legacy}:null;
}
/** One atomic synchronous journal plus independent transactional IndexedDB recovery.
 * Legacy individual keys are deliberately kept untouched for migration/recovery. */
export async function persistLocalDiary(userId:string,diary:DiaryDocument,savedAt:number):Promise<{local:boolean;indexed:boolean}>{
 if(isLocallyDeleted(userId))return {local:false,indexed:false};
 const record:LocalDiaryRecord={version:1,savedAt,diary};
 let local=false;
 try{
  const key=userStorageKey(userId,LOCAL_SNAPSHOT_KEY);
  const old=readJSON(key);
  if(!validRecord(old)||old.savedAt<=savedAt){
   const serialized=JSON.stringify(record);
   if(serialized.length<=LOCAL_STORAGE_MAX_CHARS){
    localStorage.setItem(key,serialized);
    local=true;
   }
  }
 }catch{}
 const indexed=await writeDb(userId,record).catch(()=>{cachedDbPromise=null;return false;});
 return {local,indexed};
}
export async function eraseLocalDiary(userId:string):Promise<void>{
 userStorageKey(userId,'check');
 const db=await openDb();
 await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction([STORE,HISTORY],'readwrite');
  tx.objectStore(STORE).delete(userId);
  const cursor=tx.objectStore(HISTORY).openCursor(checkpointRange(userId));
  cursor.onsuccess=()=>{const c=cursor.result;if(c){c.delete();c.continue();}};
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });
}
