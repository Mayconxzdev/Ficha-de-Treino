// Public plan offer redemption. Student account opt-in is handled with owner-scoped RLS in the client.
// Keep verify_jwt=false: open previews use a 256-bit capability token; restricted offers verify Google JWT + email.
import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
const url=Deno.env.get('SUPABASE_URL')??'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
const origin=Deno.env.get('APP_ORIGIN')??'https://meutreino.cv';
const allowLocal=Deno.env.get('ALLOW_LOCAL_ORIGIN')==='true';
const allowedOrigins=new Set([origin,'https://meutreino.cv','https://www.meutreino.cv','https://treinoficha.netlify.app','https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev',...(allowLocal?['http://localhost:3000']:[])]);
const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
function headers(req:Request):Record<string,string>{
 const from=req.headers.get('Origin')||'';
 return {'Content-Type':'application/json','Access-Control-Allow-Origin':allowedOrigins.has(from)?from:origin,
  'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'content-type,apikey,authorization,x-client-info',
  'Cache-Control':'no-store','Vary':'Origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
}
function json(req:Request,value:unknown,status=200){return new Response(JSON.stringify(value),{status,headers:headers(req)});}
async function readSmallBody(req:Request,max=4096):Promise<unknown>{
 const cl=req.headers.get('Content-Length');
 if(cl&&Number(cl)>max)throw new RangeError('size');
 if(!req.body)throw new Error('empty');
 const reader=req.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new RangeError('size');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let cursor=0;for(const c of chunks){bytes.set(c,cursor);cursor+=c.length;}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function activeAccount(uid:string):Promise<boolean>{
 const {data,error}=await admin.rpc('treinoficha_account_is_active',{p_user_id:uid});
 if(error){
  if((error as {code?:string}).code==='42883')return true;
  throw error;
 }
 return data===true;
}
async function sha(input:string){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:headers(req)});
 if(req.method!=='POST')return json(req,{error:'Método não permitido.'},405);
 if(!url||!secret)return json(req,{error:'Serviço não configurado.'},503);
 const from=req.headers.get('Origin');if(from&&!allowedOrigins.has(from))return json(req,{error:'Origem não permitida.'},403);
 let body:{action?:unknown;token?:unknown}={};
 try{body=await readSmallBody(req,4096) as {action?:unknown;token?:unknown};}catch(e){return json(req,{error:e instanceof RangeError?'Pedido acima do limite.':'JSON inválido.'},e instanceof RangeError?413:400);}
 if((body.action!=='read'&&body.action!=='accept')||typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return json(req,{error:'Convite inválido.'},400);
 try{
  const {data:offer,error}=await admin.from('trainer_plan_offers').select('trainer_plan_id,coach_id,recipient_email,revoked_at,expires_at').eq('token_hash',await sha(body.token)).maybeSingle();
  if(error)throw error;
  if(!offer||offer.revoked_at||Date.parse(offer.expires_at)<=Date.now()||!await activeAccount(offer.coach_id))return json(req,{error:'Este convite expirou ou foi revogado.'},404);
  const restrictedEmail=offer.recipient_email?.trim().toLowerCase()||null;
  if(body.action==='accept'||restrictedEmail){
   const jwt=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'').trim();
   if(!jwt){
    if(body.action==='read'&&restrictedEmail)return json(req,{restricted:true,requiresAuth:true,expiresAt:offer.expires_at});
    return json(req,{error:'Entre com Google para adicionar esta ficha à sua conta.'},401);
   }
   const {data:{user},error:userError}=await admin.auth.getUser(jwt);
   if(userError||!user?.id||!await activeAccount(user.id))return json(req,{error:'Autenticação inválida.'},401);
   if(restrictedEmail){
    const confirmed=Boolean(user.email_confirmed_at||(user as {confirmed_at?:string}).confirmed_at);
    if(!confirmed||user.email?.trim().toLowerCase()!==restrictedEmail)return json(req,{error:'Este convite foi enviado a outra conta Google.'},403);
   }
  }
  const {data:record,error:planError}=await admin.from('trainer_plans').select('plan').eq('id',offer.trainer_plan_id).maybeSingle();
  if(planError)throw planError;
  if(!record?.plan)return json(req,{error:'Ficha não está mais disponível.'},404);
  return json(req,{plan:record.plan,restricted:Boolean(restrictedEmail),expiresAt:offer.expires_at});
 }catch{console.error('trainer offer error');return json(req,{error:'Não foi possível abrir o convite.'},500);}
});
