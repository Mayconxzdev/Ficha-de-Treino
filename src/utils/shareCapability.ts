export type ShareMode='viewer'|'editor';
const HEX_TOKEN_RE=/^[a-f0-9]{64}$/;
export function isShareToken(value:string):boolean {return HEX_TOKEN_RE.test(value);}
export function freshShareToken():string {
  const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
  return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
}
export async function hashShareToken(token:string):Promise<string> {
  if(!isShareToken(token))throw new Error('Token inválido.');
  const bytes=new TextEncoder().encode(token);
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}
export function readShareHash(hash:string):{token:string;mode:ShareMode}|null {
  const p=new URLSearchParams(hash.replace(/^#/,''));
  const token=p.get('coach') ?? p.get('share');
  if(!token||!isShareToken(token))return null;
  return {token,mode:p.has('coach')?'editor':'viewer'};
}
export function makeShareUrl(token:string,permission:ShareMode,origin:string):string {
  if(!isShareToken(token))throw new Error('Token inválido.');
  return `${origin.replace(/\/$/,'')}/#${permission==='editor'?'coach':'share'}=${token}`;
}