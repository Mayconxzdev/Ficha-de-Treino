import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { recentDeletionSession, validDeletionBody } from './policy.ts';

const url=Deno.env.get('SUPABASE_URL')??'';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
const origin=Deno.env.get('APP_ORIGIN')??'https://meutreino.cv';
const allowLocal=Deno.env.get('ALLOW_LOCAL_ORIGIN')==='true';
const allowedOrigins=new Set([origin,'https://meutreino.cv','https://www.meutreino.cv','https://treinoficha.netlify.app','https://meu-treino-v19-preview.meutreino-mayconxzdev.workers.dev',...(allowLocal?['http://localhost:3000']:[])]);
function headers(req:Request){
 const from=req.headers.get('origin')??'';
 return {'content-type':'application/json; charset=utf-8','access-control-allow-origin':allowedOrigins.has(from)?from:origin,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'apikey,authorization,content-type,x-client-info','cache-control':'no-store','vary':'Origin','x-content-type-options':'nosniff'};
}
function json(req:Request,body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:headers(req)});}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:headers(req)});
 if(req.method!=='POST')return json(req,{code:'method'},405);
 if(!url||!secret)return json(req,{code:'unavailable'},503);
 const from=req.headers.get('origin');
 if(from&&!allowedOrigins.has(from))return json(req,{code:'origin'},403);
 const jwt=req.headers.get('authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
 if(!jwt)return json(req,{code:'auth'},401);
 let body:unknown;
 try{const raw=await req.text();if(raw.length>500)return json(req,{code:'body'},413);body=JSON.parse(raw);}
 catch{return json(req,{code:'body'},400);}
 if(!validDeletionBody(body))return json(req,{code:'confirmation'},400);
 // A deployed endpoint is not permission to erase live user data before a verified backup.
 // Enable only after an operator has validated encrypted backup and isolated restoration.
 if(Deno.env.get('ACCOUNT_DELETE_ENABLED')!=='true')return json(req,{code:'disabled'},503);
 const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
 let started=false,accountDeleted=false;
 try{
  const [claimResult,userResult]=await Promise.all([admin.auth.getClaims(jwt),admin.auth.getUser(jwt)]);
  const uid=userResult.data.user?.id;
  if(claimResult.error||userResult.error||!uid)return json(req,{code:'auth'},401);
  const sessionId=recentDeletionSession(claimResult.data?.claims,uid,Math.floor(Date.now()/1000));
  if(!sessionId)return json(req,{code:'reauth'},428);
  const begin=await admin.rpc('treinoficha_begin_account_deletion',{p_user_id:uid,p_session_id:sessionId});
  if(begin.error)return json(req,{code:'unavailable'},503);
  if(begin.data!==true)return json(req,{code:'auth'},401);
  started=true;
  // Bounded work: the operation is resumable with the same authenticated user.
  // Query a fresh first page after every deletion; never skip names by offset.
  async function removeObjects():Promise<boolean>{
   for(let batch=0;batch<10;batch++){
    const {data,error}=await admin.rpc('treinoficha_account_deletion_objects',{p_user_id:uid});
    if(error||!Array.isArray(data))throw Error('inventory');
    if(data.length===0)return true;
    const groups=new Map<string,string[]>();
    for(const item of data){
     if(typeof item?.bucket_id!=='string'||typeof item?.name!=='string')throw Error('inventory');
     groups.set(item.bucket_id,[...(groups.get(item.bucket_id)??[]),item.name]);
    }
    for(const [bucket,paths] of groups){
     const result=await admin.storage.from(bucket).remove(paths);
     if(result.error)throw Error('storage');
    }
   }
   return false;
  }
  if(!await removeObjects())return json(req,{code:'pending',accountDeleted:false},202);
  // Auth deletion cascades the owner-scoped diary, plans and invitations.
  // The RLS tombstone prevents fresh writes while this operation is pending.
  const deletion=await admin.auth.admin.deleteUser(uid,false);
  if(deletion.error)return json(req,{code:'pending',accountDeleted:false},202);
  accountDeleted=true;
  // Handle a late in-flight Storage upload and record operator-visible status.
  if(!await removeObjects())return json(req,{code:'cleanup',accountDeleted:true},202);
  const finish=await admin.rpc('treinoficha_finish_account_deletion',{p_user_id:uid});
  if(finish.error||finish.data!==true)return json(req,{code:'cleanup',accountDeleted:true},202);
  return json(req,{code:'deleted',accountDeleted:true});
 }catch{
  // No tokens, emails, user IDs, filenames or personal data in logs.
  return json(req,{code:accountDeleted?'cleanup':started?'pending':'unavailable',accountDeleted},started?202:503);
 }
});
