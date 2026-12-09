// Read-only public plan offers. Student account opt-in is handled with owner-scoped RLS in the client.
// Keep verify_jwt=false: anonymous preview uses a 256-bit random capability token.
import {createClient} from 'npm:@supabase/supabase-js@2.120.0';
const url=Deno.env.get('SUPABASE_URL')??'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
const origin=Deno.env.get('APP_ORIGIN')??'https://meutreino.cv';
const allowedOrigins=new Set([origin,'https://meutreino.cv','https://www.meutreino.cv','https://treinoficha.netlify.app','http://localhost:3000']);
const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
function headers(req:Request):Record<string,string>{
 const from=req.headers.get('Origin')||'';
 return {'Content-Type':'application/json','Access-Control-Allow-Origin':allowedOrigins.has(from)?from:origin,
  'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'content-type,apikey,authorization,x-client-info',
  'Cache-Control':'no-store','Vary':'Origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
}
function json(req:Request,value:unknown,status=200){return new Response(JSON.stringify(value),{status,headers:headers(req)});}
async function activeAccount(uid:string):Promise<boolean>{
 const {data,error}=await admin.rpc('treinoficha_account_is_active',{p_user_id:uid});
 if(error)throw error;
 return data===true;
}
async function sha(input:string){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:headers(req)});
 if(req.method!=='POST')return json(req,{error:'Método não permitido.'},405);
 if(!url||!secret)return json(req,{error:'Serviço não configurado.'},503);
 const from=req.headers.get('Origin');if(from&&!allowedOrigins.has(from))return json(req,{error:'Origem não permitida.'},403);
 if(Number(req.headers.get('Content-Length')||0)>4000)return json(req,{error:'Pedido acima do limite.'},413);
 let body:{action?:unknown;token?:unknown}={};try{body=await req.json();}catch{return json(req,{error:'JSON inválido.'},400);}
 if((body.action!=='read'&&body.action!=='accept')||typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return json(req,{error:'Convite inválido.'},400);
 try{
  const {data:offer,error}=await admin.from('trainer_plan_offers').select('trainer_plan_id,coach_id,recipient_email,revoked_at,expires_at').eq('token_hash',await sha(body.token)).maybeSingle();
  if(error)throw error;
  if(!offer||offer.revoked_at||Date.parse(offer.expires_at)<=Date.now()||!await activeAccount(offer.coach_id))return json(req,{error:'Este convite expirou ou foi revogado.'},404);
  if(body.action==='accept'){
   const jwt=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');
   if(!jwt)return json(req,{error:'Entre com Google para adicionar esta ficha à sua conta.'},401);
   const {data:{user},error:userError}=await admin.auth.getUser(jwt);
   if(userError||!user?.id||!await activeAccount(user.id))return json(req,{error:'Autenticação inválida.'},401);
   if(offer.recipient_email && user.email?.trim().toLowerCase()!==offer.recipient_email.toLowerCase())return json(req,{error:'Este convite foi enviado a outra conta Google.'},403);
  }
  const {data:record,error:planError}=await admin.from('trainer_plans').select('plan').eq('id',offer.trainer_plan_id).maybeSingle();
  if(planError)throw planError;
  if(!record?.plan)return json(req,{error:'Ficha não está mais disponível.'},404);
  return json(req,{plan:record.plan,restricted:!!offer.recipient_email,expiresAt:offer.expires_at});
 }catch{console.error('trainer offer error');return json(req,{error:'Não foi possível abrir o convite.'},500);}
});