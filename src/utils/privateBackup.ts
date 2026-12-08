import type { DiaryDocument } from '../types/diary';
import { mergeDiaries, parseDiaryBackup } from './diary';
import { bodyPhotoPath } from './measurePhotos';

const MB = 1024 * 1024;
export const PRIVATE_BACKUP_LIMIT = 48 * MB;
const MAX_PHOTO_BYTES = 4 * MB;
const MAX_PHOTO_TOTAL = 28 * MB;
const MAGIC = new TextEncoder().encode('TFB1');
const HEADER_SIZE = 32; // 4 magic + 16 salt + 12 IV
const ITERATIONS = 600_000;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Bytes = Uint8Array<ArrayBuffer>;
type Photo = { path: string; jpeg: Bytes };
export type PhotoArchive = { diary: DiaryDocument; ownerId: string; photos: Photo[] };
export type PhotoStore = {
  put: (path:string, jpeg:Bytes) => Promise<'created'|'existing'>;
  remove: (paths:string[]) => Promise<void>;
};

function passwordBytes(password: string): Bytes {
  if (password.length < 12 || password.length > 512) throw new Error('Use uma senha de 12 a 512 caracteres para o backup.');
  return new TextEncoder().encode(password);
}
async function backupKey(password:string, salt:Bytes):Promise<CryptoKey> {
  const key = await crypto.subtle.importKey('raw',passwordBytes(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function toBase64(bytes:Bytes):string {
  const chunks:string[]=[];
  for(let i=0;i<bytes.length;i+=0x4000) chunks.push(String.fromCharCode(...bytes.subarray(i,i+0x4000)));
  return btoa(chunks.join(''));
}
function fromBase64(value:unknown):Bytes {
  if(typeof value!=='string'||value.length>Math.ceil(MAX_PHOTO_BYTES/3)*4||!(/^[A-Za-z0-9+/]*={0,2}$/).test(value)) throw new Error('Foto inválida no backup.');
  const binary=atob(value);
  return Uint8Array.from(binary,c=>c.charCodeAt(0));
}
function validateJpeg(bytes:Bytes):void {
  if(bytes.length<4||bytes.length>MAX_PHOTO_BYTES||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217) throw new Error('Fotografia inválida ou acima de 4 MB.');
}
function references(diary:DiaryDocument,ownerId:string):Set<string> {
  if(!uuid.test(ownerId)) throw new Error('Identificação de conta inválida.');
  const paths=new Set<string>();
  for(const m of diary.measurements){
    if(m.photoPaths===undefined)continue;
    if(!Array.isArray(m.photoPaths)||m.photoPaths.length>500)throw new Error('Avaliação com fotografias inválidas.');
    for(const path of m.photoPaths){
      if(typeof path!=='string')throw new Error('Caminho de fotografia inválido.');
      const [owner,measure,filename,...rest]=path.split('/');
      if(rest.length||owner!==ownerId||measure!==m.id||!filename?.endsWith('.jpg')||!uuid.test(filename.slice(0,-4))||bodyPhotoPath(owner,measure,filename.slice(0,-4))!==path)throw new Error('O backup contém fotografias não pertencentes à conta ou a esta avaliação.');
      paths.add(path);
    }
  }
  return paths;
}

export async function createPrivateBackup(diary:DiaryDocument,ownerId:string,password:string,readPhoto:(path:string)=>Promise<Blob>):Promise<Blob>{
  passwordBytes(password);
  // Freeze input before any network request so photos and diary refer to the same snapshot.
  const snapshot=parseDiaryBackup(JSON.stringify(diary));
  const paths=references(snapshot,ownerId);
  let size=0;
  const photos:{path:string;jpeg:string}[]=[];
  for(const path of paths){
    const blob=await readPhoto(path);
    if(blob.size>MAX_PHOTO_BYTES||size+blob.size>MAX_PHOTO_TOTAL)throw new Error('O backup com fotos excede o limite de 28 MiB de imagens. Use a exportação JSON e guarde as fotos separadamente.');
    const bytes=new Uint8Array(await blob.arrayBuffer());
    validateJpeg(bytes);size+=bytes.length;
    photos.push({path,jpeg:toBase64(bytes)});
  }
  const plaintext=new TextEncoder().encode(JSON.stringify({version:1,ownerId,diary:snapshot,photos}));
  if(plaintext.length+HEADER_SIZE+16>PRIVATE_BACKUP_LIMIT)throw new Error('O backup excede 48 MiB.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const header=new Uint8Array(HEADER_SIZE);header.set(MAGIC);header.set(salt,4);header.set(iv,20);
  const key=await backupKey(password,salt);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},key,plaintext);
  return new Blob([header,cipher],{type:'application/octet-stream'});
}

export async function openPrivateBackup(file:Blob,password:string):Promise<PhotoArchive>{
  if(file.size<HEADER_SIZE+16||file.size>PRIVATE_BACKUP_LIMIT)throw new Error('Tamanho inválido do backup.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!MAGIC.every((b,i)=>bytes[i]===b))throw new Error('Formato de backup cifrado não reconhecido.');
  const header=bytes.slice(0,HEADER_SIZE),salt=header.slice(4,20),iv=header.slice(20,32);
  const key=await backupKey(password,salt);
  let plain:ArrayBuffer;
  try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:header},key,bytes.slice(HEADER_SIZE));}
  catch{throw new Error('Senha incorreta ou backup alterado/corrompido. Nenhum dado foi importado.');}
  const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain)) as Record<string,unknown>;
  if(!payload||typeof payload!=='object'||payload.version!==1||typeof payload.ownerId!=='string'||!Array.isArray(payload.photos))throw new Error('Conteúdo do backup inválido.');
  const diary=parseDiaryBackup(JSON.stringify(payload.diary));
  const expected=references(diary,payload.ownerId);
  const photos:Photo[]=[];let size=0;
  if(payload.photos.length!==expected.size)throw new Error('O backup não contém todas as fotografias.');
  for(const item of payload.photos){
    if(!item||typeof item!=='object'||!expected.delete(item.path))throw new Error('Fotografia inesperada ou duplicada no backup.');
    const jpeg=fromBase64(item.jpeg);
    validateJpeg(jpeg);size+=jpeg.length;
    if(size>MAX_PHOTO_TOTAL)throw new Error('O backup excede o limite de fotografias.');
    photos.push({path:item.path,jpeg});
  }
  if(expected.size)throw new Error('O backup não contém todas as fotografias.');
  return {diary,ownerId:payload.ownerId,photos};
}

/** Restore using immutable object paths. Never overwrite existing bytes; roll
 * back only files created by this attempt if an upload fails. */
export async function restorePrivateBackup(archive:PhotoArchive, current:DiaryDocument, ownerId:string, store:PhotoStore, assertCurrent:()=>void=()=>{}):Promise<DiaryDocument>{
  if(!uuid.test(ownerId))throw new Error('Conta inválida.');
  const expected=references(archive.diary,archive.ownerId);
  references(current,ownerId);
  assertCurrent();
  const paths=new Map<string,string>(),created:string[]=[];
  if(archive.photos.length!==expected.size)throw new Error('Backup incompleto.');
  for(const photo of archive.photos){
    if(!expected.delete(photo.path))throw new Error('Fotografia inesperada ou duplicada.');
    validateJpeg(photo.jpeg);
    const [,measure,filename]=photo.path.split('/');
    paths.set(photo.path,bodyPhotoPath(ownerId,measure,filename.slice(0,-4)));
  }
  if(expected.size)throw new Error('Backup incompleto.');
  const snapshot=structuredClone(archive.diary);
  snapshot.measurements=snapshot.measurements.map(m=>m.photoPaths?{...m,photoPaths:m.photoPaths.map(path=>paths.get(path)!)}:m);
  const currentById=new Map(current.measurements.map(m=>[m.id,m]));
  // Duplicate measurement IDs retain newer local data and any valid references.
  snapshot.measurements=snapshot.measurements.map(m=>{
    const old=currentById.get(m.id);
    if(!old)return m;
    const combined=[...new Set([...(old.photoPaths??[]),...(m.photoPaths??[])])];
    if(combined.length>500)throw new Error('Uma avaliação excede o limite de segurança de referências de fotos. Nenhum arquivo foi importado.');
    return {...m,...old,photoPaths:combined};
  });
  const merged=mergeDiaries(snapshot,current);
  try{
    for(const photo of archive.photos){
      const target=paths.get(photo.path)!;
      if(await store.put(target,photo.jpeg)==='created')created.push(target);
    }
    assertCurrent();
    return merged;
  }catch(error){
    if(created.length){
      try{await store.remove(created);}
      catch{throw new Error('A restauração falhou e alguns arquivos novos não puderam ser removidos. As fichas não foram alteradas; verifique a nuvem antes de tentar novamente.');}
    }
    throw error;
  }
}

export function sameBytes(a:Uint8Array,b:Uint8Array):boolean {
  return a.length===b.length&&a.every((byte,i)=>byte===b[i]);
}
