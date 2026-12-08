/** User-owned browser fallback. Never reuse the same keys between accounts. */
export function userStorageKey(userId: string, key: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) throw new Error('Identificador de conta inválido');
  return `ficha_user_${userId}_${key}`;
}

export function deletedAccountKey(userId:string):string {
  userStorageKey(userId,'check');
  return `ficha_deleted_account_${userId}`;
}
export function clearDeletedAccountStorage(storage:Storage,userId:string):void {
  const prefix=userStorageKey(userId,'');
  for(const key of Array.from({length:storage.length},(_,i)=>storage.key(i))){
    if(key&&(key.startsWith(prefix)||key===`ficha_cloud_saved_fingerprint_${userId}`))storage.removeItem(key);
  }
  storage.setItem(deletedAccountKey(userId),'1');
}
const deletedInMemory=new Set<string>();
export function isLocallyDeleted(userId:string):boolean {
  if(deletedInMemory.has(userId))return true;
  try{return localStorage.getItem(deletedAccountKey(userId))==='1';}catch{return false;}
}
export async function markAccountDeleted(userId:string):Promise<void> {
  deletedInMemory.add(userId);
  try{clearDeletedAccountStorage(localStorage,userId);}catch{}
  window.dispatchEvent(new CustomEvent('treinoficha-account-deleted',{detail:userId}));
  await import('./localDiaryStore').then(m=>m.eraseLocalDiary(userId)).catch(()=>{});
}
