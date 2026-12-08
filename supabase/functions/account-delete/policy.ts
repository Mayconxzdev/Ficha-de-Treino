export const DELETE_CONFIRMATION = 'EXCLUIR MINHA CONTA';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECENT_METHODS=new Set(['oauth','password','otp','magiclink','totp','sso/saml']);
export function validDeletionBody(body:unknown):boolean{
 if(!body||typeof body!=='object'||Array.isArray(body))return false;
 const record=body as Record<string,unknown>;
 return Object.keys(record).length===1&&record.confirmation===DELETE_CONFIRMATION;
}
/** Call only after cryptographic JWT verification AND getUser(). */
export function recentDeletionSession(claims:unknown,uid:string,nowSeconds:number):string|null{
 if(!claims||typeof claims!=='object'||!UUID.test(uid))return null;
 const c=claims as Record<string,unknown>;
 if(c.sub!==uid||c.role!=='authenticated'||c.is_anonymous===true||typeof c.session_id!=='string'||!UUID.test(c.session_id)||!Array.isArray(c.amr))return null;
 const recent=c.amr.some(item=>{
  if(!item||typeof item!=='object')return false;
  const a=item as Record<string,unknown>;
  return typeof a.method==='string'&&RECENT_METHODS.has(a.method)&&typeof a.timestamp==='number'&&Number.isFinite(a.timestamp)&&a.timestamp<=nowSeconds+30&&a.timestamp>=nowSeconds-600;
 });
 return recent?c.session_id:null;
}
