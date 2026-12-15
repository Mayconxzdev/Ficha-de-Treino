import {canSubmitAssessment,consentVersion,parseProfile,type Profile} from './assessmentProfile.ts';
type Status='pending'|'submitted';
export interface AssessmentStore{
 read(hash:string,now:string):Promise<Status|null>;
 submit(hash:string,now:string,profile:Profile):Promise<boolean>;
}
async function readSmallBody(req:Request,max=2048):Promise<unknown>{
 const contentLength=req.headers.get('content-length');
 if(contentLength&&Number(contentLength)>max)throw new RangeError('size');
 if(!req.body)throw Error('body');
 const reader=req.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new RangeError('size')}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let cursor=0;for(const chunk of chunks){bytes.set(chunk,cursor);cursor+=chunk.length}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function tokenHash(token:string){const buffer=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));return [...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('')}
export function assessmentHandler(store:AssessmentStore,origin:string){
 const allowed=new Set([origin,'https://meutreino.cv','https://www.meutreino.cv','https://treinoficha.netlify.app','https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev']);
 return async(req:Request)=>{
  const from=req.headers.get('origin');
  const responseOrigin=from&&allowed.has(from)?from:origin;
  const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':responseOrigin,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'content-type,apikey','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(from&&!allowed.has(from))return json({error:'Origem não permitida.'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return json({error:'Método não permitido.'},405);
  let raw:unknown;
  try{raw=await readSmallBody(req)}catch(e){return json({error:'Pedido inválido.'},e instanceof RangeError?413:400)}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return json({error:'Pedido inválido.'},400);
  const b=raw as Record<string,unknown>;
  if(typeof b.token!=='string'||! /^[a-f0-9]{64}$/.test(b.token)||(b.action!=='read'&&b.action!=='submit'))return json({error:'Link inválido.'},400);
  if(Object.keys(b).some(k=>!['token','action','profile','consent'].includes(k)))return json({error:'Pedido inválido.'},400);
  const hash=await tokenHash(b.token),now=new Date().toISOString();
  try{
   if(b.action==='submit'){
    const profile=parseProfile(b.profile);
    if(!profile||!canSubmitAssessment(profile)||b.consent!==consentVersion)return json({error:'Revise as respostas e confirme o consentimento.'},400);
    if(await store.submit(hash,now,profile))return json({status:'submitted'});
    if(await store.read(hash,now)==='submitted')return json({status:'submitted'});
    return json({error:'Este link expirou, foi revogado ou não está disponível.'},404);
   }
   const status=await store.read(hash,now);
   return status?json({status}):json({error:'Este link expirou, foi revogado ou não está disponível.'},404);
  }catch{return json({error:'Não foi possível concluir a solicitação.'},503)}
 };
}
