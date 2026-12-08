import type {DiaryDocument} from '../types/diary';
import {DIARY_STORAGE_KEY,isDiaryDocument} from '../utils/diary';
import {isLocallyDeleted,userStorageKey} from './scopedStorage';

export const LOCAL_SNAPSHOT_KEY='ficha_diary_snapshot_v10';
const DB='treinoficha-local-v10',STORE='diaries';
export interface LocalDiaryRecord {version:1;savedAt:number;diary:DiaryDocument}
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
function openDb():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(!globalThis.indexedDB){reject(new Error('IndexedDB indisponível'));return;}
  const request=indexedDB.open(DB,1);
  let settled=false;
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE);};
  request.onblocked=()=>{settled=true;reject(new Error('Banco local bloqueado por outra aba'));};
  request.onerror=()=>{settled=true;reject(request.error);};
  request.onsuccess=()=>{
   if(settled){request.result.close();return;}
   settled=true;request.result.onversionchange=()=>request.result.close();resolve(request.result);
  };
 });
}
async function readDb(userId:string):Promise<unknown>{
 const db=await openDb();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readonly');
  const req=tx.objectStore(STORE).get(userId);
  let value:unknown;req.onsuccess=()=>{value=req.result;};
  tx.oncomplete=()=>resolve(value);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
async function writeDb(userId:string,record:LocalDiaryRecord):Promise<boolean>{
 const db=await openDb();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite');const store=tx.objectStore(STORE);
  const req=store.get(userId);let wrote=false;
  req.onsuccess=()=>{
   if(isLocallyDeleted(userId)){tx.abort();return;}
   const old=req.result;
   if(!validRecord(old)||old.savedAt<=record.savedAt){store.put(record,userId);wrote=true;}
  };
  tx.oncomplete=()=>resolve(wrote);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
/** Load before mounting App so sync never mistakes an unhydrated device for a blank diary. */
export async function loadLocalDiary(userId:string):Promise<LocalDiaryRecord|null>{
 const key=userStorageKey(userId,LOCAL_SNAPSHOT_KEY);
 if(isLocallyDeleted(userId))return null;
 const local=readJSON(key);
 const db=await readDb(userId).catch(()=>null);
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
  if(!validRecord(old)||old.savedAt<=savedAt){localStorage.setItem(key,JSON.stringify(record));local=true;}
 }catch{}
 const indexed=await writeDb(userId,record).catch(()=>false);
 return {local,indexed};
}
export async function eraseLocalDiary(userId:string):Promise<void>{
 userStorageKey(userId,'check');
 const db=await openDb();
 try{await new Promise<void>((resolve,reject)=>{
  const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(userId);
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });}finally{db.close();}
}
